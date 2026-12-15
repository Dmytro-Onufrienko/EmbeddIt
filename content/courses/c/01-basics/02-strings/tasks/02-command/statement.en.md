---
title: "Parsing a command"
---

## What to do

The ground station sends text commands. Parse each one: work out which command it is and check that it is written
correctly.

## Input

Lines until the end of input, one command per line; up to 1 000 000 lines, each up to 100 characters. Valid commands:

- `SET <name> <integer>` — three parts separated by spaces;
- `GET <name>` — two parts.

A name is one word of up to 31 characters. The integer may have a minus sign and otherwise consists of digits only.

## Output

For every line, one line of answer:

- for `SET` — `set <name> = <number>`;
- for `GET` — `get <name>`;
- for anything else (an unknown command, missing or extra parts, a number with letters) — `error`.

## Example explained

`SET SPEED 42` is a valid command, the answer is `set SPEED = 42`. `GET SPEED` — `get SPEED`. `FLY HOME` is not a
command, so `error`.

## Edge cases

The hidden tests include `SET` with a number containing letters (`120x`, `abc`), `GET` without a name and commands with
an extra word at the end.
