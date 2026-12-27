#pragma once
#include <stdbool.h>
#include <stdint.h>
#include "driver/i2c_master.h"

typedef struct {
    uint32_t sequence;
    const char *action; // NULL for a screen tap
    unsigned x, y;
} studio_event_t;

void controls_start(i2c_master_dev_handle_t lamp, bool (*touch)(unsigned *, unsigned *));
void controls_frame(uint32_t sequence, bool playing);
bool controls_next(studio_event_t *event);
void controls_overlay(uint16_t *pixels);
