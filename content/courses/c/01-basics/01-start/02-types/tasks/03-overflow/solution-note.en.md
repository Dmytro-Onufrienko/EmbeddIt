One pass, the sum in `int32_t` (holds 10⁵ × 2000), compared with `INT16_MIN`/`INT16_MAX`. The check must come before storing into `int16_t`: after a signed overflow it is too late to check.
