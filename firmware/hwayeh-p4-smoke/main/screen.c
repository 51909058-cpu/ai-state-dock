#include "driver/i2c_master.h"
#include "esp_check.h"
#include "esp_lcd_mipi_dsi.h"
#include "esp_lcd_panel_ops.h"
#include "esp_ldo_regulator.h"
#include "font8x8_basic.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "smoke_test.h"

#ifdef CONFIG_DOCK_PANEL_4_3_INCH
#include "panel_4_3_dsi_touch_a.h"
#else
#include "panel_4_dsi_touch_a.h"
#endif

static const char *TAG = "dock_dsi";

static esp_err_t prepare_panel(void)
{
    const i2c_master_bus_config_t bus_config = {
        .i2c_port = I2C_NUM_0,
        .sda_io_num = GPIO_NUM_7,
        .scl_io_num = GPIO_NUM_8,
        .clk_source = I2C_CLK_SRC_DEFAULT,
        .glitch_ignore_cnt = 7,
        .flags.enable_internal_pullup = true,
    };
    const i2c_device_config_t panel_control = {
        .dev_addr_length = I2C_ADDR_BIT_LEN_7,
        .device_address = 0x45,
        .scl_speed_hz = 100000,
    };
    static const uint8_t commands[][2] = {
        {0x95, 0x11}, {0x95, 0x17}, {0x96, 0x00}, {0x96, 0xFF},
    };

    i2c_master_bus_handle_t bus;
    ESP_RETURN_ON_ERROR(i2c_new_master_bus(&bus_config, &bus), TAG, "panel I2C bus");
    esp_err_t probe = ESP_ERR_NOT_FOUND;
    for (unsigned attempt = 0; attempt < 10; ++attempt) {
        probe = i2c_master_probe(bus, panel_control.device_address, 50);
        if (probe != ESP_ERR_NOT_FOUND) {
            break;
        }
        vTaskDelay(pdMS_TO_TICKS(100));
    }
    if (probe != ESP_OK) {
        const esp_err_t codec = i2c_master_probe(bus, 0x18, 50);
        const esp_err_t touch_primary = i2c_master_probe(bus, 0x5D, 50);
        const esp_err_t touch_alternate = i2c_master_probe(bus, 0x14, 50);
        ESP_LOGE(TAG, "I2C probe GPIO7/8: backlight 0x45=%s, onboard codec 0x18=%s, "
                 "touch 0x5D=%s, touch 0x14=%s", esp_err_to_name(probe),
                 esp_err_to_name(codec), esp_err_to_name(touch_primary), esp_err_to_name(touch_alternate));
        i2c_del_master_bus(bus);
        return probe;
    }

    i2c_master_dev_handle_t device;
    esp_err_t result = i2c_master_bus_add_device(bus, &panel_control, &device);
    if (result == ESP_OK) {
        for (size_t i = 0; i < sizeof(commands) / sizeof(commands[0]); ++i) {
            result = i2c_master_transmit(device, commands[i], sizeof(commands[i]), 50);
            if (result != ESP_OK) {
                ESP_LOGE(TAG, "Panel control 0x45, command %u: %s",
                         (unsigned)(i + 1), esp_err_to_name(result));
                break;
            }
        }
        i2c_master_bus_rm_device(device);
    }
    i2c_del_master_bus(bus);
    return result;
}

esp_err_t smoke_screen(esp_lcd_panel_handle_t *out_panel)
{
    // Keep the PHY powered while the test pattern is visible.
    static esp_ldo_channel_handle_t phy_supply;
    const esp_ldo_channel_config_t ldo_config = {
        .chan_id = 3,
        .voltage_mv = 2500,
    };
    ESP_RETURN_ON_ERROR(prepare_panel(), TAG, SMOKE_PANEL_NAME " power/backlight at I2C 0x45");
    ESP_RETURN_ON_ERROR(esp_ldo_acquire_channel(&ldo_config, &phy_supply), TAG, "DSI PHY power");

    const esp_lcd_dsi_bus_config_t bus_config = {
        .bus_id = 0,
        .num_data_lanes = 2,
        .phy_clk_src = MIPI_DSI_PHY_CLK_SRC_DEFAULT,
        .lane_bit_rate_mbps = 500,
    };
    esp_lcd_dsi_bus_handle_t bus;
    ESP_RETURN_ON_ERROR(esp_lcd_new_dsi_bus(&bus_config, &bus), TAG, "two-lane DSI bus");

    const esp_lcd_dbi_io_config_t command_config = {
        .virtual_channel = 0,
        .lcd_cmd_bits = 8,
        .lcd_param_bits = 8,
    };
    esp_lcd_panel_io_handle_t io;
    ESP_RETURN_ON_ERROR(esp_lcd_new_panel_io_dbi(bus, &command_config, &io), TAG, "DSI command interface");

    const esp_lcd_dpi_panel_config_t video_config = {
        .virtual_channel = 0,
        .dpi_clk_src = MIPI_DSI_DPI_CLK_SRC_DEFAULT,
        .dpi_clock_freq_mhz = 30,
        .pixel_format = LCD_COLOR_PIXEL_FORMAT_RGB565,
#ifdef CONFIG_DOCK_STUDIO_DISPLAY
        .num_fbs = 2,
#else
        .num_fbs = 1,
#endif
        .video_timing = {
            .h_size = DOCK_LCD_WIDTH,
            .v_size = DOCK_LCD_HEIGHT,
            .hsync_back_porch = 42,
            .hsync_pulse_width = 12,
            .hsync_front_porch = 42,
            .vsync_back_porch = 2,
            .vsync_pulse_width = 8,
            .vsync_front_porch = 60,
        },
    };
    const st7701_vendor_config_t vendor = {
        .init_cmds = panel_init_commands,
        .init_cmds_size = sizeof(panel_init_commands) / sizeof(panel_init_commands[0]),
        .mipi_config = {
            .dsi_bus = bus,
            .dpi_config = &video_config,
        },
        .flags.use_mipi_interface = true,
    };
    const esp_lcd_panel_dev_config_t panel_config = {
        .reset_gpio_num = -1,
        .rgb_ele_order = LCD_RGB_ELEMENT_ORDER_RGB,
        .bits_per_pixel = 16,
        .vendor_config = (void *)&vendor,
    };
    esp_lcd_panel_handle_t panel;
    ESP_RETURN_ON_ERROR(esp_lcd_new_panel_st7701(io, &panel_config, &panel), TAG, "ST7701 panel");
    ESP_RETURN_ON_ERROR(esp_lcd_panel_reset(panel), TAG, "ST7701 reset");
    ESP_RETURN_ON_ERROR(esp_lcd_panel_init(panel), TAG, "ST7701 initialization");
    ESP_RETURN_ON_ERROR(esp_lcd_panel_disp_on_off(panel, true), TAG, "ST7701 display on");
    if (out_panel) {
        *out_panel = panel;
        return ESP_OK;
    }
    return esp_lcd_dpi_panel_set_pattern(panel, MIPI_DSI_PATTERN_BAR_VERTICAL);
}

void screen_fill(uint16_t *pixels, int x, int y, int width, int height, uint16_t color)
{
    for (int row = y; row < y + height; ++row) {
        uint16_t *line = pixels + row * DOCK_LCD_WIDTH + x;
        for (int col = 0; col < width; ++col) {
            line[col] = color;
        }
    }
}

void screen_text(uint16_t *pixels, int x, int y, int scale, uint16_t color, const char *text)
{
    while (*text && x + 8 * scale <= DOCK_LCD_WIDTH - 20) {
        unsigned char ch = *text++;
        const unsigned char *glyph = font8x8_basic[ch < 128 ? ch : '?'];
        for (int row = 0; row < 8; ++row) {
            for (int col = 0; col < 8; ++col) {
                if (glyph[row] & (1 << col)) {
                    screen_fill(pixels, x + col * scale, y + row * scale, scale, scale, color);
                }
            }
        }
        x += 8 * scale;
    }
}
