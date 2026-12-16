#include <stdio.h>
#include <stdint.h>

int main(void) {
    printf("char %zu\n", 8 * sizeof(char));
    printf("int %zu\n", 8 * sizeof(int));
    printf("float %zu\n", 8 * sizeof(float));
    printf("double %zu\n", 8 * sizeof(double));
    printf("int8_t %zu\n", 8 * sizeof(int8_t));
    printf("uint16_t %zu\n", 8 * sizeof(uint16_t));
    printf("int32_t %zu\n", 8 * sizeof(int32_t));
    printf("uint64_t %zu\n", 8 * sizeof(uint64_t));
    return 0;
}
