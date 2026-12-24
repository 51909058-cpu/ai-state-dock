#pragma once

#include <stdint.h>
#include "esp_err.h"
#include "esp_lcd_types.h"
#include "sdkconfig.h"

#ifdef CONFIG_DOCK_PANEL_4_3_INCH
#define SMOKE_PANEL_NAME "4.3-DSI-TOUCH-A"
#else
#define SMOKE_PANEL_NAME "4-DSI-TOUCH-A"
#endif

#define DOCK_LCD_WIDTH 480
#define DOCK_LCD_HEIGHT 800

esp_err_t smoke_screen(esp_lcd_panel_handle_t *out_panel);
esp_err_t smoke_wifi(void);
void peripheral_test_run(esp_lcd_panel_handle_t panel);
void studio_display_run(esp_lcd_panel_handle_t panel);
void screen_fill(uint16_t *pixels, int x, int y, int width, int height, uint16_t color);
void screen_text(uint16_t *pixels, int x, int y, int scale, uint16_t color, const char *text);
