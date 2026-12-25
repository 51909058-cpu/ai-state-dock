idf_component_register(SRCS "main.c" "screen.c" "wifi_test.c" "board.c" "board_link.c" "peripheral_test.c" "mic_test.c" "studio_display.c" "studio_controls.c"
    INCLUDE_DIRS "."
    REQUIRES esp_lcd esp_adc esp_driver_gpio esp_driver_i2c esp_driver_i2s esp_driver_uart
             esp_driver_jpeg esp_hw_support esp_wifi esp_event esp_netif esp_http_client esp_websocket_client
             nvs_flash json mbedtls)
