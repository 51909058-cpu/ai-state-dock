#pragma once

#include <stdbool.h>
#include "smoke_test.h"

#define BOARD_WIRE_SIZE 4096

void board_run(esp_lcd_panel_handle_t panel);
void board_link_run(void *arg);
void board_online(bool online);
int board_roster(const char *json);
void board_receive(const char *json);
