#include <string.h>

#include "esp_check.h"
#include "esp_event.h"
#include "esp_http_client.h"
#include "esp_log.h"
#include "esp_netif.h"
#include "esp_wifi.h"
#include "freertos/FreeRTOS.h"
#include "freertos/event_groups.h"
#include "nvs_flash.h"
#include "sdkconfig.h"
#include "smoke_test.h"

#ifndef CONFIG_DOCK_WIFI_PASSWORD
#define CONFIG_DOCK_WIFI_PASSWORD ""
#endif
#ifndef CONFIG_DOCK_PC_TEST_URL
#define CONFIG_DOCK_PC_TEST_URL ""
#endif

static const char *TAG = "dock_wifi";
#define GOT_IP BIT0
#define DISCONNECTED BIT1

#ifdef CONFIG_DOCK_STATUS_FIRMWARE
static void retry_station(void *arg, esp_event_base_t base, int32_t id, void *data)
{
    esp_wifi_connect();
}
#else
static void station_event(void *arg, esp_event_base_t base, int32_t id, void *data)
{
    EventGroupHandle_t events = arg;
    if (base == IP_EVENT && id == IP_EVENT_STA_GOT_IP) {
        const ip_event_got_ip_t *address = data;
        ESP_LOGI(TAG, "WIFI_GOT_IP: " IPSTR, IP2STR(&address->ip_info.ip));
        xEventGroupSetBits(events, GOT_IP);
    } else if (base == WIFI_EVENT && id == WIFI_EVENT_STA_DISCONNECTED) {
        const wifi_event_sta_disconnected_t *disconnected = data;
        ESP_LOGW(TAG, "WIFI_DISCONNECTED: reason=%u", (unsigned)disconnected->reason);
        xEventGroupSetBits(events, DISCONNECTED);
    }
}

static esp_err_t check_pc(void)
{
    static const char url[] = CONFIG_DOCK_PC_TEST_URL;
    if (url[0] == '\0') {
        return ESP_OK;
    }
    const esp_http_client_config_t config = {
        .url = url,
        .timeout_ms = 3000,
        .disable_auto_redirect = true,
    };
    esp_http_client_handle_t client = esp_http_client_init(&config);
    ESP_RETURN_ON_FALSE(client, ESP_ERR_NO_MEM, TAG, "HTTP client allocation");
    esp_err_t result = esp_http_client_perform(client);
    int status = esp_http_client_get_status_code(client);
    esp_http_client_cleanup(client);
    if (result != ESP_OK || status != 200) {
        ESP_LOGE(TAG, "PC_HTTP_FAIL: HTTP=%d (%s)", status, esp_err_to_name(result));
        return result == ESP_OK ? ESP_FAIL : result;
    }
    ESP_LOGI(TAG, "PC_HTTP_OK: Windows returned HTTP 200");
    return ESP_OK;
}
#endif

static esp_err_t associate(void)
{
    static const char ssid[] = CONFIG_DOCK_WIFI_SSID;
    static const char password[] = CONFIG_DOCK_WIFI_PASSWORD;
    if (ssid[0] == '\0') {
        ESP_LOGI(TAG, "WIFI_SCAN_ONLY: configure an SSID to verify DHCP and reach Windows");
        return ESP_OK;
    }

    wifi_config_t station = {0};
    ESP_RETURN_ON_FALSE(sizeof(ssid) - 1 <= sizeof(station.sta.ssid)
                        && sizeof(password) - 1 <= sizeof(station.sta.password),
                        ESP_ERR_INVALID_ARG, TAG, "SSID or password length");
    memcpy(station.sta.ssid, ssid, sizeof(ssid) - 1);
    memcpy(station.sta.password, password, sizeof(password) - 1);
    station.sta.threshold.authmode = password[0] ? WIFI_AUTH_WPA2_PSK : WIFI_AUTH_OPEN;
    station.sta.sae_pwe_h2e = WPA3_SAE_PWE_BOTH;
    ESP_RETURN_ON_ERROR(esp_wifi_set_config(WIFI_IF_STA, &station), TAG, "station configuration");

#ifdef CONFIG_DOCK_STATUS_FIRMWARE
    ESP_RETURN_ON_ERROR(esp_event_handler_register(WIFI_EVENT, WIFI_EVENT_STA_DISCONNECTED,
                        retry_station, NULL), TAG, "register station reconnect");
    return esp_wifi_connect();
#else
    EventGroupHandle_t events = xEventGroupCreate();
    ESP_RETURN_ON_FALSE(events, ESP_ERR_NO_MEM, TAG, "event group allocation");
    esp_event_handler_instance_t ip_handler = NULL;
    esp_event_handler_instance_t disconnect_handler = NULL;
    esp_err_t result = esp_event_handler_instance_register(
        IP_EVENT, IP_EVENT_STA_GOT_IP, station_event, events, &ip_handler);
    if (result == ESP_OK) {
        result = esp_event_handler_instance_register(
            WIFI_EVENT, WIFI_EVENT_STA_DISCONNECTED, station_event, events, &disconnect_handler);
    }
    if (result == ESP_OK) {
        result = esp_wifi_connect();
    }
    if (result == ESP_OK) {
        EventBits_t bits = xEventGroupWaitBits(
            events, GOT_IP | DISCONNECTED, pdFALSE, pdFALSE, pdMS_TO_TICKS(20000));
        if (bits & GOT_IP) {
            result = check_pc();
        } else {
            result = (bits & DISCONNECTED) ? ESP_FAIL : ESP_ERR_TIMEOUT;
        }
    }
    if (ip_handler) {
        esp_event_handler_instance_unregister(IP_EVENT, IP_EVENT_STA_GOT_IP, ip_handler);
    }
    if (disconnect_handler) {
        esp_event_handler_instance_unregister(WIFI_EVENT, WIFI_EVENT_STA_DISCONNECTED, disconnect_handler);
    }
    vEventGroupDelete(events);
    return result;
#endif
}

esp_err_t smoke_wifi(void)
{
    ESP_RETURN_ON_ERROR(nvs_flash_init(), TAG, "NVS initialization");
    ESP_RETURN_ON_ERROR(esp_netif_init(), TAG, "network interface initialization");
    ESP_RETURN_ON_ERROR(esp_event_loop_create_default(), TAG, "default event loop");
    ESP_RETURN_ON_FALSE(esp_netif_create_default_wifi_sta(), ESP_ERR_NO_MEM, TAG, "station interface");

    wifi_init_config_t config = WIFI_INIT_CONFIG_DEFAULT();
    ESP_RETURN_ON_ERROR(esp_wifi_init(&config), TAG, "hosted C6 initialization");
    ESP_RETURN_ON_ERROR(esp_wifi_set_storage(WIFI_STORAGE_RAM), TAG, "Wi-Fi storage");
    ESP_RETURN_ON_ERROR(esp_wifi_set_mode(WIFI_MODE_STA), TAG, "station mode");
    ESP_RETURN_ON_ERROR(esp_wifi_start(), TAG, "start hosted radio");
    ESP_RETURN_ON_ERROR(esp_wifi_scan_start(NULL, true), TAG, "scan via C6");

    uint16_t found = 0;
    ESP_RETURN_ON_ERROR(esp_wifi_scan_get_ap_num(&found), TAG, "read access point count");
    ESP_RETURN_ON_ERROR(esp_wifi_clear_ap_list(), TAG, "free scan results");
    ESP_LOGI(TAG, "WIFI_SCAN_OK: ap_count=%u", (unsigned)found);
    if (found == 0) {
        ESP_LOGW(TAG, "No 2.4 GHz AP detected. Try a nearby 2.4 GHz hotspot.");
    }
    return associate();
}
