import java.util.*;
import java.util.function.*;
import java.util.stream.*;

public class Main {
  public static void main(String[] args) {
int a = Integer.MAX_VALUE; a++; System.out.println(a); System.out.println(7 / 2 + " " + -7 / 2 + " " + -7 % 3 + " " + 7.0 / 2 + " " + 1 / 3.0);
System.out.println((int) 3.99 + " " + (int) -3.99 + " " + (char) 98 + " " + (int) 'a' + " " + ('a' + 1) + " " + (char) ('a' + 1)); long b = 1L << 40; System.out.println(b + " " + (b >> 3) + " " + (1 << 33) + " " + (-17 >> 2) + " " + (-17 >>> 28) + " " + (-17L >>> 60));
long f = 1; for (int i = 1; i <= 25; i++) f *= i; System.out.println(f); int h = 7; for (int i = 0; i < 20; i++) h = h * 31 + i; System.out.println(h);
System.out.println(0.1 + 0.2); System.out.println(1e10 + " " + 1.0e-5 + " " + 100.0 + " " + 1234567.0 + " " + 12345678.9 + " " + 3.0f + " " + 0.1f + " " + 1.0f / 3); System.out.println(5 / 2 * 2.0); byte y = (byte) 200; short z = (short) 70000; System.out.println(y + " " + z);
int x = 5; x += 3.7; System.out.println(x); x -= 'a'; System.out.println(x); char c = 'x'; c += 1; System.out.println(c); System.out.println(x++ + ++x); System.out.println(x-- - --x); int[] q = {1, 2, 3}; int i = 0; q[i++] += 10; q[i] = i++; System.out.println(Arrays.toString(q) + i);
System.out.println(Long.MAX_VALUE + 1); System.out.println(Math.abs(Integer.MIN_VALUE) + " " + Math.round(2.5) + " " + Math.round(-2.5) + " " + Math.floorMod(-7, 3) + " " + Math.pow(2, 10) + " " + Math.sqrt(2) + " " + Math.ceil(7 / 2) + " " + Math.max(1, 2L) + " " + Math.min(1.5, 2)); System.out.println(1.0 / 0 + " " + 0.0 / 0 + " " + (0.0 == -0.0) + " " + (int) Double.NaN + " " + (long) 1e30);
System.out.println(010 + 0x1F + 0b101 + 1_000); System.out.println((5 & 3) + " " + (5 | 3) + " " + (5 ^ 3) + " " + ~5); System.out.println(5 > 3 == true); final int K = 3; byte bb = K; System.out.println(bb); System.out.println('a' + 'b' + "c" + 'd' + 1); System.out.println(1 + 2 + "3" + 4 + 5);
double d = 10; System.out.println(d); System.out.println(d % 3.5); int t = true ? 1 : 0; System.out.println(t); System.out.println(true ? 1 : 2.0); System.out.println((Object) (true ? 'a' : 0)); System.out.println(1L * Integer.MAX_VALUE * 2); System.out.println(Integer.MIN_VALUE / -1); System.out.println((short) (Short.MAX_VALUE + 1));
  }
}
