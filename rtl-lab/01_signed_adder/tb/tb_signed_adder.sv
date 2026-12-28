`timescale 1ns/1ps
module tb_signed_adder;
    logic signed [15:0] a;
    logic signed [15:0] b;
    logic signed [16:0] sum;

    signed_adder dut (
        .a(a),
        .b(b),
        .sum(sum)
    );

    initial begin
        a = 5;
        b = 3;
        #10;
        if (sum !== 8)
            $error("Test Failed: sum = %0d", sum);
        else
            $display("Test Passed: sum = %0d", sum);

        a = -5;
        b = 3;
        #10;
        if (sum !== -2)
            $error("Test Failed: sum = %0d", sum);
        else
            $display("Test Passed: sum = %0d", sum);
        $finish;
    end
endmodule
