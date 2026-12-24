#include "sdkconfig.h"

#ifdef CONFIG_DOCK_STUDIO_DISPLAY

#include <inttypes.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#include "driver/i2c_master.h"
#include "driver/jpeg_decode.h"
#include "driver/uart.h"
#include "esp_http_client.h"
#include "esp_lcd_mipi_dsi.h"
#include "esp_lcd_panel_ops.h"
#include "esp_log.h"
#include "esp_rom_crc.h"
#include "esp_timer.h"
#include "font8x8_basic.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "smoke_test.h"
#include "studio_controls.h"
#include "soc/uart_pins.h"

#define FRAME_WIDTH 800
#define FRAME_HEIGHT 480
#define FRAME_BYTES (FRAME_WIDTH * FRAME_HEIGHT * sizeof(uint16_t))
#define JPEG_LIMIT (64 * 1024)
#define HEADER_LENGTH 16
#define LINK_TIMEOUT_US (7LL * 1000 * 1000)
#define USB_BAUD 921600

static const char *TAG = "studio_display";
static const uint8_t MAGIC[] = {'A', 'D', '2', '5'};

typedef struct {
    esp_lcd_panel_handle_t panel;
    uint16_t *buffers[2];
    unsigned back;
    jpeg_decoder_handle_t decoder;
    uint16_t *landscape;
    uint8_t *jpeg;
    size_t decoded_capacity;
    uint32_t sequence;
    int64_t shown_at;

} display_t;

static i2c_master_dev_handle_t touch, lamp;
static bool pressed;

static uint32_t read_be(const uint8_t *bytes)
{
    return ((uint32_t)bytes[0] << 24) | ((uint32_t)bytes[1] << 16)
         | ((uint32_t)bytes[2] << 8) | bytes[3];
}

static bool present(display_t *display)
{
    controls_overlay(display->landscape);
    uint16_t *out = display->buffers[display->back];
    for (int y = 0; y < FRAME_HEIGHT; ++y) {
        const uint16_t *row = display->landscape + y * FRAME_WIDTH;
        for (int x = 0; x < FRAME_WIDTH; ++x) {
            out[x * DOCK_LCD_WIDTH + DOCK_LCD_WIDTH - 1 - y] = row[x];
        }
    }
    if (esp_lcd_panel_draw_bitmap(display->panel, 0, 0, DOCK_LCD_WIDTH, DOCK_LCD_HEIGHT, out) != ESP_OK) {
        return false;
    }
    display->back ^= 1;
    return true;
}

static void waiting_screen(display_t *display)
{
    for (int i = 0; i < FRAME_WIDTH * FRAME_HEIGHT; ++i) display->landscape[i] = 0x1147;
    const char *label = "Waiting for Windows";
    const int scale = 3;
    int left = (FRAME_WIDTH - strlen(label) * 8 * scale) / 2;
    for (; *label; ++label, left += 8 * scale) {
        const unsigned char *glyph = font8x8_basic[(unsigned char)*label];
        for (int y = 0; y < 8 * scale; ++y) {
            for (int x = 0; x < 8 * scale; ++x) {
                if (glyph[y / scale] & (1 << (x / scale))) {
                    display->landscape[(221 + y) * FRAME_WIDTH + left + x] = 0xef17;
                }
            }
        }
    }
    present(display);
    display->sequence = 0;
    controls_frame(0);
    display->shown_at = 0;
}

static bool decode_frame(display_t *display, const uint8_t *header, size_t length)
{
    if (length < 32 || length > JPEG_LIMIT || memcmp(header, MAGIC, sizeof(MAGIC)) != 0
        || read_be(header + 8) != length || !read_be(header + 4)
        || esp_rom_crc32_le(0, display->jpeg, length) != read_be(header + 12)) return false;
    jpeg_decode_picture_info_t info;
    if (jpeg_decoder_get_info(display->jpeg, length, &info) != ESP_OK
        || info.width != FRAME_WIDTH || info.height != FRAME_HEIGHT) return false;
    const jpeg_decode_cfg_t config = {
        .output_format = JPEG_DECODE_OUT_FORMAT_RGB565,
        .rgb_order = JPEG_DEC_RGB_ELEMENT_ORDER_RGB,
    };
    uint32_t size = 0;
    if (jpeg_decoder_process(display->decoder, &config, display->jpeg, length,
                            (uint8_t *)display->landscape, display->decoded_capacity, &size) != ESP_OK
        || size != FRAME_BYTES || !present(display)) return false;
    if (!display->sequence) ESP_LOGI(TAG, "STUDIO_FRAME_OK: 800x480");
    display->sequence = read_be(header + 4);
    controls_frame(display->sequence);
    display->shown_at = esp_timer_get_time();
    return true;
}

static esp_err_t read_touch_reg(i2c_master_dev_handle_t touch, uint16_t reg, uint8_t *data, size_t size)
{
    const uint8_t address[] = {reg >> 8, reg & 0xff};
    return i2c_master_transmit_receive(touch, address, sizeof(address), data, size, 30);
}

static i2c_master_dev_handle_t open_touch(void)
{
    const i2c_master_bus_config_t pins = {
        .i2c_port = I2C_NUM_0, .sda_io_num = GPIO_NUM_7, .scl_io_num = GPIO_NUM_8,
        .clk_source = I2C_CLK_SRC_DEFAULT, .glitch_ignore_cnt = 7,
        .flags.enable_internal_pullup = true,
    };
    i2c_master_bus_handle_t bus;
    if (i2c_new_master_bus(&pins, &bus) != ESP_OK) return NULL;
    const i2c_device_config_t control = {
        .dev_addr_length = I2C_ADDR_BIT_LEN_7, .device_address = 0x45, .scl_speed_hz = 100000,
    };
    if (i2c_master_bus_add_device(bus, &control, &lamp) != ESP_OK) lamp = NULL;
    const uint8_t addresses[] = {0x5d, 0x14};
    for (size_t i = 0; i < sizeof(addresses); ++i) {
        if (i2c_master_probe(bus, addresses[i], 40) != ESP_OK) continue;
        const i2c_device_config_t config = {
            .dev_addr_length = I2C_ADDR_BIT_LEN_7, .device_address = addresses[i], .scl_speed_hz = 100000,
        };
        i2c_master_dev_handle_t device;
        if (i2c_master_bus_add_device(bus, &config, &device) != ESP_OK) continue;
        uint8_t id[4];
        if (read_touch_reg(device, 0x8140, id, sizeof(id)) == ESP_OK
            && memcmp(id, "911", 3) == 0) {
            ESP_LOGI(TAG, "STUDIO_TOUCH_OK: GT911 at 0x%02x", addresses[i]);
            return device;
        }
        i2c_master_bus_rm_device(device);
    }
    if (!lamp) i2c_del_master_bus(bus);
    ESP_LOGW(TAG, "STUDIO_TOUCH_UNAVAILABLE: GT911 did not respond");
    return NULL;
}

static bool tap(unsigned *x, unsigned *y)
{
    uint8_t status;
    if (!touch || read_touch_reg(touch, 0x814e, &status, 1) != ESP_OK
        || !(status & 0x80)) return false;
    unsigned count = status & 0x0f;
    uint8_t point[8];
    bool valid = count && count <= 5
        && read_touch_reg(touch, 0x814f, point, sizeof(point)) == ESP_OK;
    const uint8_t clear[] = {0x81, 0x4e, 0};
    i2c_master_transmit(touch, clear, sizeof(clear), 30);
    const bool was_pressed = pressed;
    if (!count) pressed = false;
    if (valid) pressed = true;
    if (!valid || was_pressed) return false;
    unsigned px = point[1] | (point[2] << 8), py = point[3] | (point[4] << 8);
    if (px >= DOCK_LCD_WIDTH || py >= DOCK_LCD_HEIGHT) return false;
    *x = py;
    *y = DOCK_LCD_WIDTH - 1 - px;
    return true;
}

typedef struct {
    uint8_t header[HEADER_LENGTH];
    size_t header_size;
    size_t body_size;
    size_t expected;
} uart_packet_t;

static void consume_uart(display_t *display, uart_packet_t *packet, uint8_t byte)
{
    if (packet->expected) {
        display->jpeg[packet->body_size++] = byte;
        if (packet->body_size == packet->expected) {
            decode_frame(display, packet->header, packet->expected);
            *packet = (uart_packet_t){0};
        }
        return;
    }
    if (packet->header_size < sizeof(MAGIC) && byte != MAGIC[packet->header_size]) {
        packet->header_size = byte == MAGIC[0] ? 1 : 0;
        packet->header[0] = MAGIC[0];
        return;
    }
    packet->header[packet->header_size++] = byte;
    if (packet->header_size == HEADER_LENGTH) {
        packet->expected = read_be(packet->header + 8);
        if (packet->expected < 32 || packet->expected > JPEG_LIMIT) *packet = (uart_packet_t){0};
    }
}

static void check_link(display_t *display)
{
    if (display->shown_at && esp_timer_get_time() - display->shown_at >= LINK_TIMEOUT_US) {
        waiting_screen(display);
    }
}

static void usb_display(display_t *display)
{
    const uart_config_t config = {
        .baud_rate = USB_BAUD, .data_bits = UART_DATA_8_BITS, .parity = UART_PARITY_DISABLE,
        .stop_bits = UART_STOP_BITS_1, .flow_ctrl = UART_HW_FLOWCTRL_DISABLE, .source_clk = UART_SCLK_DEFAULT,
    };
    if (uart_param_config(UART_NUM_0, &config) != ESP_OK
        || uart_set_pin(UART_NUM_0, U0TXD_GPIO_NUM, U0RXD_GPIO_NUM, UART_PIN_NO_CHANGE, UART_PIN_NO_CHANGE) != ESP_OK
        || uart_driver_install(UART_NUM_0, 12288, 0, 0, NULL, 0) != ESP_OK) {
        ESP_LOGE(TAG, "STUDIO_USB_FAIL");
        return;
    }
    ESP_LOGI(TAG, "STUDIO_USB_READY: UART0 %d", USB_BAUD);
    uart_packet_t packet = {0};
    int64_t last_byte = 0;
    for (;;) {
        uint8_t buffer[1024];
        int count = uart_read_bytes(UART_NUM_0, buffer, sizeof(buffer), pdMS_TO_TICKS(15));
        int64_t now = esp_timer_get_time();
        if (last_byte && now - last_byte > 250000) packet = (uart_packet_t){0};
        if (count > 0) last_byte = now;
        check_link(display);
        studio_event_t event;
        while (controls_next(&event)) {
            char reply[65];
            int size = event.action
                ? snprintf(reply, sizeof(reply), "\nACT %" PRIu32 " %s\n", event.sequence, event.action)
                : snprintf(reply, sizeof(reply), "\nTAP %" PRIu32 " %u %u\n", event.sequence, event.x, event.y);
            uart_write_bytes(UART_NUM_0, reply, size);
        }
        for (int i = 0; i < count; ++i) consume_uart(display, &packet, buffer[i]);
    }
}

static bool read_http_bytes(esp_http_client_handle_t client, uint8_t *output, size_t size)
{
    while (size) {
        int count = esp_http_client_read(client, (char *)output, size);
        if (count <= 0) return false;
        output += count;
        size -= count;
    }
    return true;
}

static void send_wifi_tap(esp_http_client_handle_t client)
{
    studio_event_t event;
    if (!controls_next(&event)) return;
    char json[78];
    int size = event.action
        ? snprintf(json, sizeof(json), "{\"sequence\":%" PRIu32 ",\"action\":\"%s\"}", event.sequence, event.action)
        : snprintf(json, sizeof(json), "{\"sequence\":%" PRIu32 ",\"x\":%u,\"y\":%u}", event.sequence, event.x, event.y);
    esp_http_client_set_post_field(client, json, size);
    esp_http_client_perform(client);
}

static void wifi_display(display_t *display)
{
    char frame_url[192], touch_url[192];
    const char *base = CONFIG_DOCK_SERVER_URL;
    if (strncmp(base, "http://", 7) || strlen(base) < 8 || strchr(base + 7, '/')
        || strlen(CONFIG_DOCK_STUDIO_DISPLAY_KEY) != 24
        || snprintf(frame_url, sizeof(frame_url), "%s/studio/display/frame", base) >= sizeof(frame_url)
        || snprintf(touch_url, sizeof(touch_url), "%s/studio/display/touch", base) >= sizeof(touch_url)) {
        ESP_LOGE(TAG, "STUDIO_WIFI_FAIL: set Windows URL and display key");
        return;
    }
    if (smoke_wifi() != ESP_OK) return;
    const esp_http_client_config_t get_config = {
        .url = frame_url, .timeout_ms = 850, .disable_auto_redirect = true,
    };
    const esp_http_client_config_t post_config = {
        .url = touch_url, .method = HTTP_METHOD_POST, .timeout_ms = 850, .disable_auto_redirect = true,
    };
    esp_http_client_handle_t get = esp_http_client_init(&get_config);
    esp_http_client_handle_t post = esp_http_client_init(&post_config);
    if (!get || !post) {
        if (get) esp_http_client_cleanup(get);
        if (post) esp_http_client_cleanup(post);
        ESP_LOGE(TAG, "STUDIO_WIFI_FAIL: HTTP client allocation");
        return;
    }
    esp_http_client_set_header(get, "X-Dock-Display-Key", CONFIG_DOCK_STUDIO_DISPLAY_KEY);
    esp_http_client_set_header(post, "X-Dock-Display-Key", CONFIG_DOCK_STUDIO_DISPLAY_KEY);
    esp_http_client_set_header(post, "Content-Type", "application/json");
    for (;;) {
        check_link(display);
        send_wifi_tap(post);
        char after[12];
        snprintf(after, sizeof(after), "%" PRIu32, display->sequence);
        esp_http_client_set_header(get, "X-Dock-After", after);
        if (esp_http_client_open(get, 0) == ESP_OK) {
            int64_t size = esp_http_client_fetch_headers(get);
            uint8_t header[HEADER_LENGTH];
            bool complete = esp_http_client_get_status_code(get) == 200 && size > HEADER_LENGTH
                && size <= JPEG_LIMIT + HEADER_LENGTH && read_http_bytes(get, header, HEADER_LENGTH)
                && read_http_bytes(get, display->jpeg, size - HEADER_LENGTH);
            esp_http_client_close(get);
            if (complete) {
                send_wifi_tap(post);
                decode_frame(display, header, size - HEADER_LENGTH);
            }
        }
        vTaskDelay(pdMS_TO_TICKS(60));
    }
}

void studio_display_run(esp_lcd_panel_handle_t panel)
{
    display_t display = {.panel = panel, .back = 1};
    if (!panel || esp_lcd_dpi_panel_get_frame_buffer(panel, 2, (void **)&display.buffers[0],
                                                   (void **)&display.buffers[1]) != ESP_OK) return;
    const jpeg_decode_engine_cfg_t decoder_config = {.timeout_ms = 150};
    if (jpeg_new_decoder_engine(&decoder_config, &display.decoder) != ESP_OK) return;
    const jpeg_decode_memory_alloc_cfg_t output = {.buffer_direction = JPEG_DEC_ALLOC_OUTPUT_BUFFER};
    const jpeg_decode_memory_alloc_cfg_t input = {.buffer_direction = JPEG_DEC_ALLOC_INPUT_BUFFER};
    size_t input_capacity = 0;
    display.landscape = jpeg_alloc_decoder_mem(FRAME_BYTES, &output, &display.decoded_capacity);
    display.jpeg = jpeg_alloc_decoder_mem(JPEG_LIMIT, &input, &input_capacity);
    if (!display.landscape || !display.jpeg || input_capacity < JPEG_LIMIT || display.decoded_capacity < FRAME_BYTES) {
        ESP_LOGE(TAG, "STUDIO_MEMORY_FAIL: JPEG buffers");
    } else {
        waiting_screen(&display);
        touch = open_touch();
        controls_start(lamp, tap);
        if (CONFIG_DOCK_WIFI_SSID[0]) wifi_display(&display);
        else usb_display(&display);
    }
    free(display.landscape);
    free(display.jpeg);
    jpeg_del_decoder_engine(display.decoder);
}

#endif
