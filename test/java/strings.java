import java.util.*;
import java.util.function.*;
import java.util.stream.*;

public class Main {
  public static void main(String[] args) {
String s = "Hello, World"; System.out.println(s.length() + s.substring(7) + s.substring(0, 5) + s.indexOf('o') + s.indexOf("o", 5) + s.lastIndexOf('o') + s.charAt(4) + s.contains("World") + s.toUpperCase() + s.replace('l', 'L') + s.replace("World", "x"));
System.out.println(Arrays.toString("a,b,,c,,".split(",")) + Arrays.toString("a b  c".split(" ")) + Arrays.toString("abc".split("")) + Arrays.toString(" x y ".trim().split("\\s+")) + Arrays.toString("a1b22c".split("\\d+")) + Arrays.toString("a,b,c".split(",", 2)) + "".split(",").length);
StringBuilder sb = new StringBuilder("abc"); sb.append(1).append('d').append(2.5).append(true).append("x").append(new char[]{'p', 'q'}).insert(0, "Z").reverse(); System.out.println(sb); sb.setCharAt(0, '#'); sb.deleteCharAt(1); sb.delete(0, 2); sb.setLength(5); System.out.println(sb + " " + sb.length() + " " + sb.indexOf("r"));
char[] c = s.toCharArray(); Arrays.sort(c); System.out.println(new String(c)); System.out.println(String.valueOf(c, 0, 3).length() + String.valueOf(3.0)); System.out.println("b".compareTo("abc") + " " + "apple".compareTo("apricot") + " " + "a".equals("A") + " " + "a".equalsIgnoreCase("A") + " " + "hello".hashCode() + " " + "".isEmpty());
System.out.println(String.join("-", "a", "b") + String.join("|", List.of("x", "y")) + "ab".repeat(3)); System.out.println(String.format("%5d|%-5s|%05.1f|%x|%c|%b|%,d|%+d|%s|%.3f|%%|%8.3e", 42, "ab", 3.14159, 255, 'z', true, 1234567, 5, null, 2.0005, 12345.678)); System.out.println(String.format("%.0f %.1f %.2f %10.2f", 0.5, 0.25, 1.005, -3.14159));
String n = null; System.out.println("v" + n + 'c' + 1.0f + 2L); int cnt = 0; for (char ch : s.toCharArray()) if (Character.isLetter(ch) && Character.isUpperCase(ch)) cnt++; System.out.println(cnt); System.out.println(Character.getNumericValue('7') + ('7' - '0') + " " + Character.toUpperCase('q') + Character.isDigit('5') + (char) (Character.toLowerCase('Q') + 1));
System.out.println("abc".chars().sum() + " " + "banana".chars().filter(x -> x == 'a').count()); System.out.println(Integer.parseInt("-42") + Integer.valueOf(8) + " " + Integer.toBinaryString(10) + " " + Integer.toHexString(-1) + " " + Integer.toString(255, 16) + " " + Long.parseLong("123456789012") + " " + Double.parseDouble("3.5e2") + " " + Integer.bitCount(255));
String text = """
    Hi
      there
    """; System.out.print(text); System.out.println("tab\tq\"uote\\ \u0041"); System.out.println("a-b-c".replaceAll("[a-c]", "<$0>") + "  x ".strip() + "|" + "Abc".startsWith("Ab") + "Abc".endsWith("c")); System.out.println(new StringBuilder("racecar").reverse().toString().equals("racecar"));
  }
}
