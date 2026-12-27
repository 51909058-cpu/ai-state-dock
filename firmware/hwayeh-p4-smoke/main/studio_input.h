// Platform-independent button, joystick and ASR state machines. Times in ms.
#pragma once
#include <stdbool.h>
#include <stdint.h>
#include <stdlib.h>

typedef enum { NONE, WAKE, PAT, PRAISE, RPS, SLEEP_SCREEN, MUTE, KNOCK,
               PREV, NEXT, LOUDER, SOFTER } input_t;

typedef struct {
    bool raw, down, held;
    int64_t changed, since;
} key_state_t;

// Claim K4 at the debounced down edge. Even if the next frame leaves
// the game, releasing or continuing to hold this press has no local effect.
static inline bool cancel_edge(key_state_t *k, bool was_down, bool playing)
{
    if (was_down || !k->down || !playing) return false;
    k->held = true;
    return true;
}

static inline input_t key_step(key_state_t *k, unsigned index, bool down, int64_t now)
{
    const input_t keys[] = {PAT, PRAISE, RPS, MUTE, KNOCK};
    if (k->raw != down) {
        k->raw = down;
        k->changed = now;
    }
    if (k->down != down && now - k->changed >= 30) {
        k->down = down;
        if (down) {
            k->held = false;
            k->since = k->changed;
            if (index != 3) return keys[index];
        } else if (index == 3 && !k->held) {
            return k->changed - k->since >= 2000 ? SLEEP_SCREEN : MUTE;
        }
    }
    if (index == 3 && k->down && down && !k->held && now - k->since >= 2000) {
        k->held = true;
        return SLEEP_SCREEN;
    }
    return NONE;
}

typedef struct {
    int x, y, samples;
    input_t axis;
    int64_t repeat;
} stick_state_t;

static inline input_t stick_step(stick_state_t *s, int x, int y, int64_t now)
{
    if (s->samples < 32) {
        s->x += x;
        s->y += y;
        if (++s->samples == 32) {
            s->x /= 32;
            s->y /= 32;
            if (s->x < 1100 || s->x > 3000) s->x = 2048;
            if (s->y < 1100 || s->y > 3000) s->y = 2048;
        }
        return NONE;
    }
    x -= s->x;
    y -= s->y;
#ifdef CONFIG_DOCK_STICK_REVERSE_X
    x = -x;
#endif
#ifdef CONFIG_DOCK_STICK_REVERSE_Y
    y = -y;
#endif
    if (abs(x) < 390 && abs(y) < 390) s->axis = NONE;
    if (s->axis == NONE) {
        if (abs(x) > 800 && abs(x) > abs(y) + 120) s->axis = x > 0 ? NEXT : PREV;
        if (abs(y) > 800 && abs(y) > abs(x) + 120) s->axis = y > 0 ? LOUDER : SOFTER;
        s->repeat = now + 500;
        return s->axis;
    }
    if (now >= s->repeat && ((s->axis == LOUDER && y > 680) ||
        (s->axis == SOFTER && y < -680))) {
        s->repeat = now + 240;
        return s->axis;
    }
    return NONE;
}

typedef struct { uint8_t command, phase; int64_t last; } asr_parser_t;
static inline input_t asr_step(asr_parser_t *p, uint8_t byte, int64_t now)
{
    if (now - p->last > 120) p->phase = 0;
    p->last = now;
    if (byte == 0xaa) p->phase = 1;
    else if (p->phase == 1 && byte >= 1 && byte <= 5) {
        p->command = byte;
        p->phase = 2;
    } else {
        bool ok = p->phase == 2 && byte == 0x55;
        p->phase = 0;
        if (ok) return (input_t)p->command;
    }
    return NONE;
}
