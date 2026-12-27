// Also runnable as a native test: cc -O2 input_test.c -o input_test
#include "../main/studio_input.h"
#define check(e) do { if (!(e)) return __LINE__; } while (0)

int main(void)
{
    const input_t physical[] = {PAT, PRAISE, RPS, MUTE, KNOCK};
    for (int i=0; i<5; ++i) {
        key_state_t k = {0};
        check(key_step(&k,i,true,0)==NONE);
        check(key_step(&k,i,false,10)==NONE);
        check(key_step(&k,i,true,15)==NONE);
        check(key_step(&k,i,true,44)==NONE);
        check(key_step(&k,i,true,45)==(i==3 ? NONE : physical[i]));
        check(key_step(&k,i,true,1800)==NONE);
        check(key_step(&k,i,false,2014)==NONE);
        check(key_step(&k,i,false,2044)==(i==3 ? MUTE : NONE));
    }
    key_state_t game = {0};
    key_step(&game,3,true,0);
    check(key_step(&game,3,true,30)==NONE);
    check(cancel_edge(&game,false,true));
    check(!cancel_edge(&game,true,true));
    check(key_step(&game,3,true,2050)==NONE);
    key_step(&game,3,false,2100);
    check(key_step(&game,3,false,2130)==NONE);
    key_state_t k={0};
    key_step(&k,3,true,0);
    key_step(&k,3,true,30);
    check(key_step(&k,3,true,1999)==NONE);
    check(key_step(&k,3,true,2000)==SLEEP_SCREEN);
    check(key_step(&k,3,true,4000)==NONE);
    key_step(&k,3,false,4100);
    check(key_step(&k,3,false,4130)==NONE);

    stick_state_t s={0};
    for (int i=0;i<32;++i) check(stick_step(&s,1840,2200,i*10)==NONE);
    check(stick_step(&s,2200,2250,330)==NONE);
    check(stick_step(&s,0,2200,350)==PREV);
    check(stick_step(&s,0,2200,1600)==NONE);
    check(stick_step(&s,1800,2200,1700)==NONE);
    check(stick_step(&s,3600,2200,1800)==NEXT);
    stick_step(&s,1840,2200,1900);
    check(stick_step(&s,1840,4095,2000)==LOUDER);
    check(stick_step(&s,1840,4095,2499)==NONE);
    check(stick_step(&s,1840,4095,2500)==LOUDER);
    stick_step(&s,1840,2200,2600);
    check(stick_step(&s,1840,0,2700)==SOFTER);

    asr_parser_t p={0};
    for (int i=1;i<=5;i++) {
        check(asr_step(&p,0xaa,10)==NONE);
        check(asr_step(&p,i,20)==NONE);
        check(asr_step(&p,0x55,30)==(input_t)i);
    }
    const unsigned char noise[]={0xbb,1,0x55,0xaa,6,0x55,0xaa,5,0xfe,0x55,0xaa,3};
    for(unsigned i=0;i<sizeof(noise);++i)check(asr_step(&p,noise[i],50+i)==NONE);
    check(asr_step(&p,0x55,200)==NONE);
    return 0;
}
