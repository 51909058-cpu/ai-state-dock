#include "sdkconfig.h"

#ifdef CONFIG_DOCK_PERIPHERAL_TEST

#include <stdatomic.h>

#include "driver/i2c_master.h"
#include "driver/i2s_std.h"
#include "esp_check.h"
#include "esp_codec_dev.h"
#include "esp_codec_dev_defaults.h"
#include "esp_heap_caps.h"
#include "freertos/FreeRTOS.h"
#include "freertos/task.h"
#include "mbedtls/base64.h"
#include "mic_test.h"

#define SAMPLE_RATE 16000
#define MAX_SAMPLES (8 * SAMPLE_RATE)
#define READ_FRAMES 160
#define CHUNK_BYTES 192

static const char *TAG = "dock_mic";
static atomic_bool key_down;
static atomic_int state;
enum { MIC_INIT, MIC_READY, MIC_RECORDING, MIC_SENDING, MIC_FAILED };

static esp_err_t open_microphone(esp_codec_dev_handle_t *out)
{
    i2c_master_bus_handle_t bus;
    const i2c_master_bus_config_t bus_config = {
        .i2c_port = I2C_NUM_0,
        .sda_io_num = GPIO_NUM_7,
        .scl_io_num = GPIO_NUM_8,
        .clk_source = I2C_CLK_SRC_DEFAULT,
        .glitch_ignore_cnt = 7,
        .flags.enable_internal_pullup = true,
    };
    ESP_RETURN_ON_ERROR(i2c_new_master_bus(&bus_config, &bus), TAG, "codec I2C bus");
    ESP_RETURN_ON_ERROR(i2c_master_probe(bus, 0x18, 50), TAG, "ES8311 probe");

    i2s_chan_handle_t rx;
    const i2s_chan_config_t channel = I2S_CHANNEL_DEFAULT_CONFIG(I2S_NUM_1, I2S_ROLE_MASTER);
    ESP_RETURN_ON_ERROR(i2s_new_channel(&channel, NULL, &rx), TAG, "mic I2S channel");
    const i2s_std_config_t format = {
        .clk_cfg = I2S_STD_CLK_DEFAULT_CONFIG(SAMPLE_RATE),
        .slot_cfg = I2S_STD_PHILIPS_SLOT_DEFAULT_CONFIG(I2S_DATA_BIT_WIDTH_16BIT, I2S_SLOT_MODE_STEREO),
        .gpio_cfg = {
            .mclk = GPIO_NUM_13, .bclk = GPIO_NUM_12, .ws = GPIO_NUM_10,
            .dout = I2S_GPIO_UNUSED, .din = GPIO_NUM_11,
        },
    };
    ESP_RETURN_ON_ERROR(i2s_channel_init_std_mode(rx, &format), TAG, "mic I2S format");
    ESP_RETURN_ON_ERROR(i2s_channel_enable(rx), TAG, "mic I2S enable");

    audio_codec_i2c_cfg_t i2c = {
        .port = I2C_NUM_0, .addr = ES8311_CODEC_DEFAULT_ADDR, .bus_handle = bus,
    };
    audio_codec_i2s_cfg_t i2s = {.port = I2S_NUM_1, .rx_handle = rx};
    const audio_codec_ctrl_if_t *ctrl = audio_codec_new_i2c_ctrl(&i2c);
    const audio_codec_data_if_t *data = audio_codec_new_i2s_data(&i2s);
    const audio_codec_gpio_if_t *gpio = audio_codec_new_gpio();
    ESP_RETURN_ON_FALSE(ctrl && data && gpio, ESP_ERR_NO_MEM, TAG, "codec interfaces");

    es8311_codec_cfg_t codec = {
        .ctrl_if = ctrl, .gpio_if = gpio, .codec_mode = ESP_CODEC_DEV_WORK_MODE_ADC,
        .use_mclk = true, .pa_pin = -1, .mclk_div = 256,
    };
    const audio_codec_if_t *chip = es8311_codec_new(&codec);
    ESP_RETURN_ON_FALSE(chip, ESP_FAIL, TAG, "ES8311 setup");
    esp_codec_dev_cfg_t config = {
        .dev_type = ESP_CODEC_DEV_TYPE_IN, .codec_if = chip, .data_if = data,
    };
    esp_codec_dev_handle_t dev = esp_codec_dev_new(&config);
    ESP_RETURN_ON_FALSE(dev, ESP_ERR_NO_MEM, TAG, "codec device");
    esp_codec_dev_sample_info_t sample = {
        .sample_rate = SAMPLE_RATE, .bits_per_sample = 16, .channel = 2, .channel_mask = 3,
    };
    ESP_RETURN_ON_FALSE(esp_codec_dev_open(dev, &sample) == ESP_CODEC_DEV_OK, ESP_FAIL, TAG, "open codec ADC");
    ESP_RETURN_ON_FALSE(esp_codec_dev_set_in_gain(dev, 24.0f) == ESP_CODEC_DEV_OK, ESP_FAIL, TAG, "mic gain");
    *out = dev;
    return ESP_OK;
}

static void send_pcm(const int16_t *samples, size_t frames)
{
    atomic_store(&state, MIC_SENDING);
    ESP_LOGI(TAG, "PCM_BEGIN %d %u", SAMPLE_RATE, (unsigned)frames);
    const uint8_t *pcm = (const uint8_t *)samples;
    const size_t total = frames * sizeof(*samples);
    int peak = 0;
    for (size_t i = 0; i < frames; ++i) {
        int value = samples[i] < 0 ? -(int)samples[i] : samples[i];
        if (value > peak) {
            peak = value;
        }
    }
    for (size_t offset = 0; offset < total; offset += CHUNK_BYTES) {
        unsigned char encoded[4 * (CHUNK_BYTES / 3) + 1];
        size_t length = total - offset < CHUNK_BYTES ? total - offset : CHUNK_BYTES;
        size_t encoded_length;
        if (mbedtls_base64_encode(encoded, sizeof(encoded), &encoded_length, pcm + offset, length) != 0) {
            ESP_LOGE(TAG, "PCM_ABORT");
            return;
        }
        ESP_LOGI(TAG, "PCM_CHUNK %u %s", (unsigned)offset, (const char *)encoded);
        vTaskDelay(pdMS_TO_TICKS(10));
    }
    ESP_LOGI(TAG, "PCM_END %d", peak);
}

static void mic_task(void *arg)
{
    esp_codec_dev_handle_t dev;
    int16_t *samples = heap_caps_malloc(MAX_SAMPLES * sizeof(*samples), MALLOC_CAP_SPIRAM | MALLOC_CAP_8BIT);
    if (!samples || open_microphone(&dev) != ESP_OK) {
        heap_caps_free(samples);
        atomic_store(&state, MIC_FAILED);
        vTaskDelete(NULL);
        return;
    }
    atomic_store(&state, MIC_READY);
    ESP_LOGI(TAG, "MIC_READY: hold K1 to record up to 8 seconds");

    int16_t stereo[READ_FRAMES * 2];
    size_t frames = 0;
    bool wait_release = false;
    bool discard_after_send = false;
    for (;;) {
        if (esp_codec_dev_read(dev, stereo, sizeof(stereo)) != ESP_CODEC_DEV_OK) {
            ESP_LOGE(TAG, "MIC_READ_FAIL");
            atomic_store(&state, MIC_FAILED);
            break;
        }
        if (discard_after_send) {
            discard_after_send = false;
            for (int i = 0; i < 12; ++i) {
                esp_codec_dev_read(dev, stereo, sizeof(stereo));
            }
            continue;
        }
        bool down = atomic_load(&key_down);
        if (!down) {
            wait_release = false;
        }
        if (down && !wait_release) {
            if (frames == 0) {
                atomic_store(&state, MIC_RECORDING);
                ESP_LOGI(TAG, "MIC_RECORDING");
            }
            for (size_t i = 0; i < READ_FRAMES; ++i) {
                samples[frames++] = stereo[2 * i];
            }
        }
        if (frames && (!down || frames == MAX_SAMPLES)) {
            send_pcm(samples, frames);
            frames = 0;
            wait_release = true;
            discard_after_send = true;
            atomic_store(&state, MIC_READY);
        }
    }
    heap_caps_free(samples);
    vTaskDelete(NULL);
}

void mic_test_start(void)
{
    if (xTaskCreate(mic_task, "mic_test", 6144, NULL, 4, NULL) != pdPASS) {
        atomic_store(&state, MIC_FAILED);
        ESP_LOGE(TAG, "MIC task allocation failed");
    }
}

void mic_test_key(bool down)
{
    atomic_store(&key_down, down);
}

const char *mic_test_status(void)
{
    static const char *const labels[] = {
        "MIC initializing", "Hold K1 to record", "Recording...",
        "Sending WAV data...", "MIC error: see serial",
    };
    return labels[atomic_load(&state)];
}

#endif
