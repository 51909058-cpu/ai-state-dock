#include <stdint.h>
#include <string.h>

#include "board.h"
#include "cJSON.h"
#include "esp_lcd_mipi_dsi.h"
#include "esp_lcd_panel_ops.h"
#include "esp_log.h"
#include "freertos/FreeRTOS.h"
#include "freertos/semphr.h"
#include "freertos/task.h"

#define SLOT_COUNT 3
#define SOURCE_SIZE 257

enum { UNKNOWN, IDLE, BUSY, WAITING, DONE, ERROR_STATE };
static const char *const labels[] = {"UNKNOWN", "IDLE", "BUSY", "WAITING", "DONE", "ERROR"};
static const uint16_t colors[] = {0x94D3, 0x95B3, 0x5DFF, 0xFED0, 0x67F1, 0xFAD0};
static const char *TAG = "dock_board";

typedef struct {
    char source[SOURCE_SIZE];
    char preview[54];
    int state;
} slot_t;

static SemaphoreHandle_t lock;
static slot_t slots[SLOT_COUNT];
static bool linked;
static unsigned revision;

static void preview_text(char *out, size_t size, const char *text)
{
    size_t index = 0;
    for (const unsigned char *ch = (const unsigned char *)text; *ch && index + 1 < size; ++ch) {
        if (*ch >= 32 && *ch < 127) {
            out[index++] = (char)*ch;
        } else if ((*ch & 0xC0) != 0x80) {
            out[index++] = *ch < 32 ? ' ' : '?';
        }
    }
    out[index] = '\0';
}

int board_roster(const char *json)
{
    cJSON *root = cJSON_ParseWithOpts(json, NULL, true);
    const cJSON *sources = cJSON_GetObjectItemCaseSensitive(root, "sources");
    int count = cJSON_GetArraySize(sources);
    if (!cJSON_IsArray(sources) || count > SLOT_COUNT) {
        cJSON_Delete(root);
        return -1;
    }

    char names[SLOT_COUNT][SOURCE_SIZE] = {0};
    for (int i = 0; i < count; ++i) {
        const cJSON *name = cJSON_GetArrayItem(sources, i);
        if (!cJSON_IsString(name) || !name->valuestring[0] || strlen(name->valuestring) >= SOURCE_SIZE) {
            cJSON_Delete(root);
            return -1;
        }
        for (int j = 0; j < i; ++j) {
            if (strcmp(names[j], name->valuestring) == 0) {
                cJSON_Delete(root);
                return -1;
            }
        }
        strcpy(names[i], name->valuestring);
    }
    cJSON_Delete(root);

    bool changed = false;
    xSemaphoreTake(lock, portMAX_DELAY);
    for (int i = 0; i < SLOT_COUNT; ++i) {
        if (strcmp(slots[i].source, names[i]) != 0) {
            slots[i] = (slot_t){0};
            strcpy(slots[i].source, names[i]);
            changed = true;
        }
    }
    if (changed) {
        ++revision;
    }
    xSemaphoreGive(lock);
    if (changed) {
        ESP_LOGI(TAG, "ROSTER: count=%d", count);
    }
    return changed;
}

void board_online(bool online)
{
    xSemaphoreTake(lock, portMAX_DELAY);
    bool changed = linked != online;
    if (changed) {
        linked = online;
        if (!online) {
            for (int i = 0; i < SLOT_COUNT; ++i) {
                slots[i].state = UNKNOWN;
                slots[i].preview[0] = '\0';
            }
        }
        ++revision;
    }
    xSemaphoreGive(lock);
    if (changed) {
        ESP_LOGI(TAG, "LINK: %s", online ? "online" : "offline");
    }
}

void board_receive(const char *json)
{
    cJSON *root = cJSON_ParseWithOpts(json, NULL, true);
    const cJSON *source = cJSON_GetObjectItemCaseSensitive(root, "source");
    const cJSON *state = cJSON_GetObjectItemCaseSensitive(root, "state");
    const cJSON *text = cJSON_GetObjectItemCaseSensitive(root, "text");
    int value = UNKNOWN;
    if (cJSON_IsString(source) && cJSON_IsString(state)) {
        static const char *const states[] = {"idle", "busy", "waiting", "done", "error"};
        for (int i = 0; i < 5; ++i) {
            if (strcmp(state->valuestring, states[i]) == 0) {
                value = i + 1;
                break;
            }
        }
    }
    if (value != UNKNOWN) {
        char preview[sizeof(slots[0].preview)] = {0};
        if (cJSON_IsString(text)) {
            preview_text(preview, sizeof(preview), text->valuestring);
        }
        xSemaphoreTake(lock, portMAX_DELAY);
        for (int i = 0; linked && i < SLOT_COUNT; ++i) {
            if (slots[i].source[0] && strcmp(slots[i].source, source->valuestring) == 0) {
                if (slots[i].state != value || strcmp(slots[i].preview, preview) != 0) {
                    slots[i].state = value;
                    strcpy(slots[i].preview, preview);
                    ++revision;
                    ESP_LOGI(TAG, "STATE: slot=%d source=%s state=%s", i + 1, slots[i].source, labels[value]);
                }
                break;
            }
        }
        xSemaphoreGive(lock);
    }
    cJSON_Delete(root);
}

static void draw_status(uint16_t *pixels, const slot_t *view, bool online)
{
    screen_fill(pixels, 0, 0, DOCK_LCD_WIDTH, DOCK_LCD_HEIGHT, 0x0865);
    screen_text(pixels, 29, 35, 4, 0xFFFF, "AI State Dock");
    screen_text(pixels, 30, 93, 2, online ? colors[DONE] : colors[UNKNOWN],
              online ? "WINDOWS ONLINE" : "WAITING FOR WINDOWS");
    for (int i = 0; i < SLOT_COUNT; ++i) {
        int y = 148 + i * 213;
        int state = view[i].state;
        bool selected = view[i].source[0] != '\0';
        char name[30];
        preview_text(name, sizeof(name), selected ? view[i].source : "Unassigned");
        screen_fill(pixels, 24, y, 432, 187, 0x190A);
        screen_fill(pixels, 24, y, 7, 187, colors[state]);
        screen_text(pixels, 45, y + 25, 3, 0xFFFF, name);
        screen_text(pixels, 45, y + 79, 4, colors[state], selected ? labels[state] : "IDLE");
        screen_text(pixels, 45, y + 137, 2, 0xC65B, view[i].preview);
    }
}

void board_run(esp_lcd_panel_handle_t panel)
{
    lock = xSemaphoreCreateMutex();
    if (!lock) {
        ESP_LOGE(TAG, "BOARD_FAIL: mutex allocation");
        return;
    }
    void *frame_buffer = NULL;
    if (panel && esp_lcd_dpi_panel_get_frame_buffer(panel, 1, &frame_buffer) != ESP_OK) {
        ESP_LOGE(TAG, "BOARD_FAIL: display framebuffer");
        panel = NULL;
    }
    if (xTaskCreate(board_link_run, "dock_link", 8192, NULL, 4, NULL) != pdPASS) {
        ESP_LOGE(TAG, "BOARD_FAIL: link task allocation");
    }

    unsigned rendered = (unsigned)-1;
    while (panel) {
        xSemaphoreTake(lock, portMAX_DELAY);
        unsigned current = revision;
        bool online = linked;
        slot_t view[SLOT_COUNT];
        if (current != rendered) {
            memcpy(view, slots, sizeof(view));
        }
        xSemaphoreGive(lock);
        if (current != rendered) {
            draw_status(frame_buffer, view, online);
            esp_err_t err = esp_lcd_panel_draw_bitmap(panel, 0, 0, DOCK_LCD_WIDTH, DOCK_LCD_HEIGHT, frame_buffer);
            if (err != ESP_OK) {
                ESP_LOGE(TAG, "BOARD_FAIL: draw %s", esp_err_to_name(err));
            } else if (rendered == (unsigned)-1) {
                ESP_LOGI(TAG, "BOARD_DISPLAY_OK: 480x800");
            }
            rendered = current;
        }
        vTaskDelay(pdMS_TO_TICKS(100));
    }
}
