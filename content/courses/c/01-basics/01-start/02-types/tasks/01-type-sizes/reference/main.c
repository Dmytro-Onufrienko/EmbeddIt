#include <stdio.h>
#include <stdint.h>

int main(void) {
    printf("char %zu\n", sizeof(char));
    printf("int %zu\n", sizeof(int));
    printf("float %zu\n", sizeof(float));
    printf("double %zu\n", sizeof(double));
    printf("int8_t %zu\n", sizeof(int8_t));
    printf("uint16_t %zu\n", sizeof(uint16_t));
    printf("int32_t %zu\n", sizeof(int32_t));
    printf("uint64_t %zu\n", sizeof(uint64_t));
    return 0;
}
