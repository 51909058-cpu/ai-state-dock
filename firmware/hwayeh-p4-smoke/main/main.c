#include "esp_log.h"
#include "board.h"
#include "smoke_test.h"

static const char *TAG = "dock_smoke";

void app_main(void)
{
#if defined(CONFIG_DOCK_STATUS_FIRMWARE) || defined(CONFIG_DOCK_PERIPHERAL_TEST)
#ifdef CONFIG_DOCK_PERIPHERAL_TEST
    ESP_LOGI(TAG, "Peripheral test / HWAYEH ESP32-P4 / Waveshare " SMOKE_PANEL_NAME);
#else
    ESP_LOGI(TAG, "AI State Dock / HWAYEH ESP32-P4 + C6 / Waveshare " SMOKE_PANEL_NAME);
#endif
    esp_lcd_panel_handle_t panel = NULL;
    esp_err_t display = smoke_screen(&panel);
    if (display != ESP_OK) {
        ESP_LOGE(TAG, "DSI_FAIL: %s", esp_err_to_name(display));
    }
#ifdef CONFIG_DOCK_PERIPHERAL_TEST
    peripheral_test_run(panel);
#elif defined(CONFIG_DOCK_STUDIO_DISPLAY)
    studio_display_run(panel);
#else
    board_run(panel);
#endif
#else
    ESP_LOGI(TAG, "HWAYEH ESP32-P4 + C6 / Waveshare " SMOKE_PANEL_NAME " smoke test");

    esp_err_t display = smoke_screen(NULL);
    if (display == ESP_OK) {
        ESP_LOGI(TAG, "DSI_PATTERN_STARTED: look for full-screen vertical color bars");
    } else {
        ESP_LOGE(TAG, "DSI_FAIL: %s", esp_err_to_name(display));
    }

    esp_err_t wifi = smoke_wifi();
    if (wifi != ESP_OK) {
        ESP_LOGE(TAG, "WIFI_FAIL: %s", esp_err_to_name(wifi));
    }
#endif
}
