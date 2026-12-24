#include <stdio.h>
#include <string.h>

#include "board.h"
#include "driver/uart.h"
#include "esp_http_client.h"
#include "esp_log.h"
#include "esp_timer.h"
#include "esp_websocket_client.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "soc/uart_pins.h"

#ifndef CONFIG_DOCK_SERVER_URL
#define CONFIG_DOCK_SERVER_URL ""
#endif

#define LEASE_US (7 * 1000 * 1000)
static const char *TAG = "dock_link";
static char wire[BOARD_WIRE_SIZE];
static size_t offset;

static void usb_loop(void)
{
    const uart_config_t config = {
        .baud_rate = 115200, .data_bits = UART_DATA_8_BITS,
        .parity = UART_PARITY_DISABLE, .stop_bits = UART_STOP_BITS_1,
        .flow_ctrl = UART_HW_FLOWCTRL_DISABLE, .source_clk = UART_SCLK_DEFAULT,
    };
    esp_err_t err = uart_param_config(UART_NUM_0, &config);
    if (err == ESP_OK) {
        err = uart_set_pin(UART_NUM_0, U0TXD_GPIO_NUM, U0RXD_GPIO_NUM,
                           UART_PIN_NO_CHANGE, UART_PIN_NO_CHANGE);
    }
    if (err == ESP_OK) {
        err = uart_driver_install(UART_NUM_0, 2 * BOARD_WIRE_SIZE, 0, 0, NULL, 0);
    }
    if (err != ESP_OK) {
        ESP_LOGE(TAG, "UART install: %s", esp_err_to_name(err));
        return;
    }
    uart_set_rx_timeout(UART_NUM_0, 2);
    ESP_LOGI(TAG, "BOARD_USB_READY: UART0 115200");
    uint8_t buffer[256];
    int64_t last_roster = 0;
    bool overflow = false;
    for (;;) {
        int size = uart_read_bytes(UART_NUM_0, buffer, sizeof(buffer), pdMS_TO_TICKS(200));
        for (int i = 0; i < size; ++i) {
            if (buffer[i] == '\n') {
                wire[offset] = '\0';
                if (!overflow && offset && strcmp(wire, "{\"online\":false}") == 0) {
                    last_roster = 0;
                    board_online(false);
                } else if (!overflow && offset && board_roster(wire) >= 0) {
                    last_roster = esp_timer_get_time();
                    board_online(true);
                } else if (!overflow && offset) {
                    board_receive(wire);
                }
                offset = 0;
                overflow = false;
            } else if (buffer[i] == '\0' || offset + 1 >= sizeof(wire)) {
                overflow = true;
            } else if (!overflow) {
                wire[offset++] = (char)buffer[i];
            }
        }
        if (last_roster && esp_timer_get_time() - last_roster >= LEASE_US) {
            last_roster = 0;
            board_online(false);
        }
    }
}

static void on_socket(void *arg, esp_event_base_t base, int32_t id, void *data)
{
    const esp_websocket_event_data_t *event = data;
    if (id == WEBSOCKET_EVENT_CONNECTED) {
        board_online(true);
    } else if (id == WEBSOCKET_EVENT_DISCONNECTED || id == WEBSOCKET_EVENT_CLOSED
               || id == WEBSOCKET_EVENT_FINISH) {
        offset = 0;
        board_online(false);
    } else if (id == WEBSOCKET_EVENT_DATA && event->op_code == 0x1) {
        if (event->payload_offset == 0) {
            offset = 0;
        }
        if (event->payload_len <= 0 || event->payload_len >= (int)sizeof(wire)
            || event->payload_offset != (int)offset || event->data_len < 0
            || event->data_len > event->payload_len - event->payload_offset) {
            offset = 0;
            return;
        }
        memcpy(wire + offset, event->data_ptr, event->data_len);
        offset += event->data_len;
        if (offset == event->payload_len) {
            wire[offset] = '\0';
            board_receive(wire);
            offset = 0;
        }
    }
}

typedef struct {
    char data[BOARD_WIRE_SIZE];
    size_t size;
    bool overflow;
} http_body_t;

static esp_err_t read_roster(esp_http_client_event_t *event)
{
    http_body_t *body = event->user_data;
    if (event->event_id == HTTP_EVENT_ON_DATA) {
        if (event->data_len >= sizeof(body->data) - body->size) {
            body->overflow = true;
        } else if (!body->overflow) {
            memcpy(body->data + body->size, event->data, event->data_len);
            body->size += event->data_len;
        }
    }
    return ESP_OK;
}

static void wifi_loop(void)
{
    const char *base = CONFIG_DOCK_SERVER_URL;
    size_t base_len = strlen(base);
    if (strncmp(base, "http://", 7) != 0 || base_len < 8 || strchr(base + 7, '/')) {
        ESP_LOGE(TAG, "Set Windows URL to http://HOST:PORT");
        return;
    }
    char roster_url[160];
    char ws_url[160];
    if (snprintf(roster_url, sizeof(roster_url), "%s/board", base) >= sizeof(roster_url)
        || snprintf(ws_url, sizeof(ws_url), "ws://%s/ws", base + 7) >= sizeof(ws_url)) {
        ESP_LOGE(TAG, "Windows URL is too long");
        return;
    }
    esp_err_t err = smoke_wifi();
    if (err != ESP_OK) {
        ESP_LOGE(TAG, "Wi-Fi startup: %s", esp_err_to_name(err));
        return;
    }
    static http_body_t body;
    esp_http_client_config_t http_config = {
        .url = roster_url, .timeout_ms = 2000, .disable_auto_redirect = true,
        .event_handler = read_roster, .user_data = &body,
    };
    esp_websocket_client_config_t ws_config = {
        .uri = ws_url, .reconnect_timeout_ms = 2000, .network_timeout_ms = 3000,
        .ping_interval_sec = 10, .pingpong_timeout_sec = 20, .buffer_size = BOARD_WIRE_SIZE,
        .enable_close_reconnect = true,
    };
    esp_http_client_handle_t http = esp_http_client_init(&http_config);
    esp_websocket_client_handle_t ws = esp_websocket_client_init(&ws_config);
    if (!http || !ws || esp_websocket_register_events(ws, WEBSOCKET_EVENT_ANY, on_socket, NULL) != ESP_OK) {
        ESP_LOGE(TAG, "HTTP/WebSocket client initialization");
        if (http) {
            esp_http_client_cleanup(http);
        }
        if (ws) {
            esp_websocket_client_destroy(ws);
        }
        return;
    }

    bool started = false;
    int64_t last_roster = 0;
    for (;;) {
        body.size = 0;
        body.overflow = false;
        int changed = -1;
        if (esp_http_client_perform(http) == ESP_OK && esp_http_client_get_status_code(http) == 200
            && !body.overflow) {
            body.data[body.size] = '\0';
            changed = board_roster(body.data);
        }
        const int64_t now = esp_timer_get_time();
        if (changed >= 0) {
            last_roster = now;
        }
        if (started && (changed > 0 || now - last_roster >= LEASE_US)) {
            esp_websocket_client_stop(ws);
            board_online(false);
            started = false;
        }
        if (!started && changed >= 0) {
            started = esp_websocket_client_start(ws) == ESP_OK;
        }
        vTaskDelay(pdMS_TO_TICKS(2000));
    }
}

void board_link_run(void *arg)
{
    if (CONFIG_DOCK_WIFI_SSID[0]) {
        wifi_loop();
    } else {
        usb_loop();
    }
    vTaskDelete(NULL);
}
