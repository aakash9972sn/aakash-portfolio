# 16-bit signed adder

Two signed 16-bit inputs range from −32,768 to 32,767. Their sum can range from −65,536 to 65,534. A signed 17-bit result covers the entire range. The design copies each input sign bit into bit 16 before addition. The adder is combinational.

## Why the second test matters

In four bits, `1011` represents −5. Extending the sign to five bits gives `11011` (−5), while padding with a zero gives `01011` (+11). In the actual 16-bit design, padding −5 with zero would turn it into 65,531. Adding 3 would then produce 65,534. The first test would still pass, but the second would catch that mistake.

## Reproduce in Vivado 2025.2

1. Create an RTL project targeting Artix-7 `xc7a35tcpg236-1`.
2. Add [signed_adder.sv](rtl/signed_adder.sv) as a design source. Use `signed_adder` as the design top.
3. Add [tb_signed_adder.sv](tb/tb_signed_adder.sv) as a simulation source. Set `tb_signed_adder` as the simulation top.
4. Run behavioral simulation. Set a, b and sum to Signed Decimal in the waveform window and use Zoom Fit.
5. Compare both intervals with the observations below. The testbench checks at 10 ns and 20 ns. The 10 ns wait controls when the testbench checks the result. Physical delay requires timing analysis.

## Behavioral observations

| Interval | a | b | Expected | Observed |
|---|---:|---:|---:|---:|
| 0–10 ns | 5 | 3 | 8 | 8 |
| 10–20 ns | −5 | 3 | −2 | −2 |

![Behavioral simulation for the two input pairs](docs/waveform.png)

The second case exercises the sign extension of a. Both cases keep b positive.

## Next checks

- Capture the RTL schematic using Open Elaborated Design.
- Check a negative b, two negative inputs, cancellation and both extreme sums.
- Record synthesis and timing results only after running the relevant analyses.
