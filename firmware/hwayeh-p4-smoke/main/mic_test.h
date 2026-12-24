#pragma once

#include <stdbool.h>

void mic_test_start(void);
void mic_test_key(bool down);
const char *mic_test_status(void);
