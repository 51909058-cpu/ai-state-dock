#include "smoke_test.h"

#ifdef CONFIG_DOCK_PERIPHERAL_TEST

#include <inttypes.h>
#include <limits.h>
#include <math.h>
#include <stdatomic.h>
#include <stdio.h>

#include "driver/gpio.h"
#include "driver/i2s_std.h"
#include "driver/uart.h"
#include "esp_adc/adc_oneshot.h"
#include "esp_lcd_mipi_dsi.h"
#include "esp_lcd_panel_ops.h"
#include "esp_log.h"
#include "esp_timer.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "mic_test.h"

#define ASR_UART UART_NUM_1
#define AUDIO_RATE 16000
#define AUDIO_BLOCK 160
#define AUDIO_TONE_FRAMES (18 * AUDIO_BLOCK)
#define AUDIO_FADE_FRAMES 160
#define DEBOUNCE_MS 30

static const char *TAG = "dock_peripherals";

typedef struct {
    const char *name;
    gpio_num_t gpio;
    bool down;
    bool candidate;
    int64_t since_us;
    uint32_t presses;
} button_t;

static button_t buttons[] = {
    {.name = "K1", .gpio = GPIO_NUM_2},
    {.name = "K2", .gpio = GPIO_NUM_3},
    {.name = "K3", .gpio = GPIO_NUM_4},
    {.name = "K4", .gpio = GPIO_NUM_5},
    {.name = "SW", .gpio = GPIO_NUM_30},
};

typedef struct {
    adc_channel_t channel;
    int raw;
    int min;
    int max;
    bool valid;
} axis_t;

static axis_t axes[] = {
    {.channel = ADC_CHANNEL_5, .min = INT_MAX},
    {.channel = ADC_CHANNEL_4, .min = INT_MAX},
};

static adc_oneshot_unit_handle_t joystick;
static TaskHandle_t audio_task;
static atomic_uint tones_queued;
static atomic_bool audio_error;
static uint32_t asr_bytes;
static char asr_last[3 * 8 + 1];

static esp_err_t init_buttons(void)
{
    gpio_config_t config = {
        .mode = GPIO_MODE_INPUT,
        .pull_up_en = GPIO_PULLUP_ENABLE,
    };
    for (size_t i = 0; i < sizeof(buttons) / sizeof(buttons[0]); ++i) {
        config.pin_bit_mask |= 1ULL << buttons[i].gpio;
    }
    return gpio_config(&config);
}

static esp_err_t init_joystick(void)
{
    const adc_oneshot_unit_init_cfg_t unit_config = {.unit_id = ADC_UNIT_1};
    const adc_oneshot_chan_cfg_t channel_config = {
        .atten = ADC_ATTEN_DB_12,
        .bitwidth = ADC_BITWIDTH_12,
    };
    esp_err_t err = adc_oneshot_new_unit(&unit_config, &joystick);
    if (err != ESP_OK) {
        return err;
    }
    for (size_t i = 0; i < sizeof(axes) / sizeof(axes[0]); ++i) {
        err = adc_oneshot_config_channel(joystick, axes[i].channel, &channel_config);
        if (err != ESP_OK) {
            adc_oneshot_del_unit(joystick);
            joystick = NULL;
            return err;
        }
    }
    return ESP_OK;
}

static esp_err_t init_asr(void)
{
    const uart_config_t config = {
        .baud_rate = CONFIG_DOCK_ASR_UART_BAUD,
        .data_bits = UART_DATA_8_BITS,
        .parity = UART_PARITY_DISABLE,
        .stop_bits = UART_STOP_BITS_1,
        .flow_ctrl = UART_HW_FLOWCTRL_DISABLE,
        .source_clk = UART_SCLK_DEFAULT,
    };
#ifdef CONFIG_DOCK_ASR_UART_TX
    const int tx_pin = GPIO_NUM_47;
#else
    const int tx_pin = UART_PIN_NO_CHANGE;
    esp_err_t direction = gpio_set_direction(GPIO_NUM_47, GPIO_MODE_INPUT);
    if (direction != ESP_OK) {
        return direction;
    }
#endif
    esp_err_t err = uart_param_config(ASR_UART, &config);
    if (err == ESP_OK) {
        err = uart_set_pin(ASR_UART, tx_pin, GPIO_NUM_48, UART_PIN_NO_CHANGE, UART_PIN_NO_CHANGE);
    }
    if (err == ESP_OK) {
        err = gpio_pullup_en(GPIO_NUM_48);
    }
    if (err == ESP_OK) {
        err = uart_driver_install(ASR_UART, 2048, 0, 0, NULL, 0);
    }
    if (err == ESP_OK) {
        ESP_LOGI(TAG, "ASR_READY: RX=GPIO48 (PA2), TX=%d, baud=%d 8N1",
                 tx_pin, CONFIG_DOCK_ASR_UART_BAUD);
    }
    return err;
}

static void test_audio(void *arg)
{
    i2s_chan_handle_t tx = arg;
    int16_t stereo[AUDIO_BLOCK * 2];
    for (;;) {
        ulTaskNotifyTake(pdTRUE, portMAX_DELAY);
        esp_err_t err = ESP_OK;
        // Leave silence before and after the tone. Both slots carry the same sample.
        for (int frame = -2 * AUDIO_BLOCK; frame < AUDIO_TONE_FRAMES + 3 * AUDIO_BLOCK; frame += AUDIO_BLOCK) {
            for (int i = 0; i < AUDIO_BLOCK; ++i) {
                int position = frame + i;
                int16_t sample = 0;
                if (position >= 0 && position < AUDIO_TONE_FRAMES) {
                    int edge = AUDIO_TONE_FRAMES - 1 - position;
                    if (edge > position) {
                        edge = position;
                    }
                    float gain = edge >= AUDIO_FADE_FRAMES ? 1.0f : (float)edge / AUDIO_FADE_FRAMES;
                    sample = (int16_t)(5500.0f * gain * sinf(position * (2.0f * 3.14159265f * 660.0f / AUDIO_RATE)));
                }
                stereo[2 * i] = sample;
                stereo[2 * i + 1] = sample;
            }
            size_t written;
            err = i2s_channel_write(tx, stereo, sizeof(stereo), &written, 200);
            if (err != ESP_OK || written != sizeof(stereo)) {
                if (err == ESP_OK) {
                    err = ESP_FAIL;
                }
                break;
            }
        }
        atomic_store(&audio_error, err != ESP_OK);
        if (err == ESP_OK) {
            atomic_fetch_add(&tones_queued, 1);
            ESP_LOGI(TAG, "I2S_TONE_QUEUED: verify an audible 660 Hz tone");
        } else {
            ESP_LOGE(TAG, "I2S_WRITE_FAIL: %s", esp_err_to_name(err));
        }
    }
}

static esp_err_t init_audio(void)
{
    i2s_chan_config_t channel_config = I2S_CHANNEL_DEFAULT_CONFIG(I2S_NUM_0, I2S_ROLE_MASTER);
    channel_config.auto_clear_after_cb = true;
    channel_config.dma_frame_num = AUDIO_BLOCK;
    const i2s_std_config_t config = {
        .clk_cfg = I2S_STD_CLK_DEFAULT_CONFIG(AUDIO_RATE),
        .slot_cfg = I2S_STD_PHILIPS_SLOT_DEFAULT_CONFIG(I2S_DATA_BIT_WIDTH_16BIT, I2S_SLOT_MODE_STEREO),
        .gpio_cfg = {
            .mclk = I2S_GPIO_UNUSED,
            .bclk = GPIO_NUM_32,
            .ws = GPIO_NUM_31,
            .dout = GPIO_NUM_33,
            .din = I2S_GPIO_UNUSED,
        },
    };

    i2s_chan_handle_t tx;
    esp_err_t err = i2s_new_channel(&channel_config, &tx, NULL);
    if (err != ESP_OK) {
        return err;
    }
    err = i2s_channel_init_std_mode(tx, &config);
    if (err == ESP_OK) {
        err = i2s_channel_enable(tx);
        if (err == ESP_OK && xTaskCreate(test_audio, "test_tone", 4096, tx, 4, &audio_task) != pdPASS) {
            i2s_channel_disable(tx);
            err = ESP_ERR_NO_MEM;
        }
    }
    if (err != ESP_OK) {
        i2s_del_channel(tx);
    }
    return err;
}

static void poll_buttons(int64_t now, bool asr_ready)
{
    for (size_t i = 0; i < sizeof(buttons) / sizeof(buttons[0]); ++i) {
        button_t *button = &buttons[i];
        bool sample = gpio_get_level(button->gpio) == 0;
        if (sample != button->candidate) {
            button->candidate = sample;
            button->since_us = now;
        }
        if (sample == button->down || now - button->since_us < DEBOUNCE_MS * 1000) {
            continue;
        }
        button->down = sample;
        if (button->gpio == GPIO_NUM_2) {
            mic_test_key(sample);
        }
        if (sample) {
            ++button->presses;
            if (button->gpio == GPIO_NUM_5 && audio_task) {
                xTaskNotifyGive(audio_task);
            }
#ifdef CONFIG_DOCK_ASR_UART_TX
            if (button->gpio == GPIO_NUM_4 && asr_ready) {
                int sent = uart_write_bytes(ASR_UART, "PING\r\n", 6);
                ESP_LOGI(TAG, "ASR_TX: %d bytes, check ASRPRO for PING or its configured reply", sent);
            }
#endif
        }
        ESP_LOGI(TAG, "BUTTON %s GPIO%d %s count=%" PRIu32,
                 button->name, button->gpio, sample ? "DOWN" : "UP", button->presses);
    }
}

static void poll_asr(void)
{
    uint8_t bytes[128];
    int length = uart_read_bytes(ASR_UART, bytes, sizeof(bytes), 0);
    if (length <= 0) {
        return;
    }
    asr_bytes += length;
    asr_last[0] = '\0';
    int tail = length > 8 ? length - 8 : 0;
    for (int i = tail; i < length; ++i) {
        snprintf(asr_last + (i - tail) * 3, 4, "%02X ", (unsigned)bytes[i]);
    }
    ESP_LOGI(TAG, "ASR_RX: %d bytes total=%" PRIu32 " last=%s", length, asr_bytes, asr_last);
    ESP_LOG_BUFFER_HEX_LEVEL(TAG, bytes, length, ESP_LOG_INFO);
}

static void poll_joystick(void)
{
    for (size_t i = 0; i < sizeof(axes) / sizeof(axes[0]); ++i) {
        axis_t *axis = &axes[i];
        int raw;
        axis->valid = adc_oneshot_read(joystick, axis->channel, &raw) == ESP_OK;
        if (!axis->valid) {
            continue;
        }
        axis->raw = raw;
        if (raw < axis->min) {
            axis->min = raw;
        }
        if (raw > axis->max) {
            axis->max = raw;
        }
    }
}

static void render(uint16_t *pixels, bool buttons_ok, bool asr_ready)
{
    const uint16_t white = 0xFFFF;
    const uint16_t muted = 0xAD55;
    const uint16_t accent = 0x5DFF;
    const uint16_t active = 0x67F1;
    char line[52];

    screen_fill(pixels, 0, 0, DOCK_LCD_WIDTH, DOCK_LCD_HEIGHT, 0x0865);
    screen_text(pixels, 28, 35, 4, white, "Hardware Test");
    screen_text(pixels, 28, 103, 3, accent, "Buttons");
    if (buttons_ok) {
        for (size_t i = 0; i < sizeof(buttons) / sizeof(buttons[0]); ++i) {
            const button_t *button = &buttons[i];
            snprintf(line, sizeof(line), "%s G%-2d  %-4s  #%" PRIu32, button->name, button->gpio,
                     button->down ? "DOWN" : "UP", button->presses);
            screen_text(pixels, 32, 148 + (int)i * 40, 2, button->down ? active : white, line);
        }
    } else {
        screen_text(pixels, 32, 148, 2, white, "GPIO init failed");
    }

    screen_text(pixels, 28, 374, 3, accent, "Joystick");
    for (size_t i = 0; i < sizeof(axes) / sizeof(axes[0]); ++i) {
        const axis_t *axis = &axes[i];
        if (axis->valid) {
            snprintf(line, sizeof(line), "%c %4d  min %4d max %4d", "XY"[i], axis->raw, axis->min, axis->max);
        } else {
            snprintf(line, sizeof(line), "%c ADC unavailable", "XY"[i]);
        }
        screen_text(pixels, 32, 421 + (int)i * 37, 2, white, line);
    }

    screen_text(pixels, 28, 524, 3, accent, "ASRPRO UART");
    if (asr_ready) {
        snprintf(line, sizeof(line), "RX %" PRIu32 " bytes at %d", asr_bytes, CONFIG_DOCK_ASR_UART_BAUD);
        screen_text(pixels, 32, 573, 2, asr_bytes ? active : white, line);
        screen_text(pixels, 32, 610, 2, muted, asr_bytes ? asr_last : "Waiting for serial data");
    } else {
        screen_text(pixels, 32, 573, 2, white, "UART init failed");
    }

    screen_text(pixels, 28, 676, 3, accent, "I2S speaker");
    if (audio_task && !atomic_load(&audio_error)) {
        snprintf(line, sizeof(line), "K4 plays tone  #%" PRIu32, (uint32_t)atomic_load(&tones_queued));
        screen_text(pixels, 32, 723, 2, white, line);
    } else {
        screen_text(pixels, 32, 723, 2, white, "I2S error: see serial");
    }
    screen_text(pixels, 32, 765, 2, accent, mic_test_status());
}

void peripheral_test_run(esp_lcd_panel_handle_t panel)
{
    esp_err_t button_err = init_buttons();
    esp_err_t joy_err = init_joystick();
    esp_err_t asr_err = init_asr();
    esp_err_t audio_err = init_audio();
    mic_test_start();

    ESP_LOGI(TAG, "PERIPHERAL_INIT: buttons=%s adc=%s uart=%s i2s=%s",
             esp_err_to_name(button_err), esp_err_to_name(joy_err),
             esp_err_to_name(asr_err), esp_err_to_name(audio_err));

    void *frame_buffer = NULL;
    if (panel && esp_lcd_dpi_panel_get_frame_buffer(panel, 1, &frame_buffer) != ESP_OK) {
        ESP_LOGE(TAG, "Display framebuffer unavailable, continue over serial");
        panel = NULL;
    }

    int64_t next_display = 0;
    int64_t next_joystick_log = 0;
    bool display_logged = false;
    for (;;) {
        int64_t now = esp_timer_get_time();
        if (button_err == ESP_OK) {
            poll_buttons(now, asr_err == ESP_OK);
        }
        if (asr_err == ESP_OK) {
            poll_asr();
        }
        if (joy_err == ESP_OK) {
            poll_joystick();
            if (now >= next_joystick_log) {
                if (axes[0].valid && axes[1].valid) {
                    ESP_LOGI(TAG, "JOYSTICK X=%d [%d..%d] Y=%d [%d..%d]",
                             axes[0].raw, axes[0].min, axes[0].max, axes[1].raw, axes[1].min, axes[1].max);
                } else {
                    ESP_LOGW(TAG, "JOYSTICK read failed: X=%s Y=%s",
                             axes[0].valid ? "OK" : "FAIL", axes[1].valid ? "OK" : "FAIL");
                }
                next_joystick_log = now + 1000000;
            }
        }
        if (panel && now >= next_display) {
            render(frame_buffer, button_err == ESP_OK, asr_err == ESP_OK);
            esp_err_t err = esp_lcd_panel_draw_bitmap(panel, 0, 0, DOCK_LCD_WIDTH, DOCK_LCD_HEIGHT, frame_buffer);
            if (err != ESP_OK) {
                ESP_LOGE(TAG, "PERIPHERAL_DISPLAY_FAIL: %s", esp_err_to_name(err));
                panel = NULL;
            } else if (!display_logged) {
                ESP_LOGI(TAG, "PERIPHERAL_DISPLAY_READY");
                display_logged = true;
            }
            next_display = now + 200000;
        }
        vTaskDelay(pdMS_TO_TICKS(10));
    }
}

#endif
