module signed_adder(
    input  logic signed [15:0] a,
    input  logic signed [15:0] b,
    output logic signed [16:0] sum
);
    logic signed [16:0] a_ext;
    logic signed [16:0] b_ext;

    assign a_ext = {a[15], a};
    assign b_ext = {b[15], b};
    assign sum = a_ext + b_ext;
endmodule
