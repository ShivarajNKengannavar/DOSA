import java.util.*;
import java.io.*;
class Main {
  static class Res implements AutoCloseable { final String n; Res(String n) { this.n = n; System.out.println("open " + n); } public void close() { System.out.println("close " + n); } }
  static int use() { try (Res r = new Res("ret")) { return 5; } finally { System.out.println("fin"); } }
  public static void main(String[] args) throws IOException {
    Scanner sc = new Scanner(System.in);
    int n = sc.nextInt(); System.out.println(n + "[" + sc.nextLine() + "]"); System.out.println("[" + sc.nextLine() + "]");
    System.out.println(sc.nextLong() + " " + sc.nextDouble() + " " + sc.nextBoolean() + " " + sc.next());
    System.out.println(sc.hasNextInt() + " " + sc.hasNext() + " " + sc.hasNextDouble());
    try { sc.nextInt(); } catch (InputMismatchException e) { System.out.println("IME " + e.getMessage()); }
    System.out.println(sc.next()); try { sc.nextInt(); } catch (InputMismatchException e) { System.out.println("big " + e.getMessage()); } System.out.println(sc.nextLong());
    System.out.println("(" + sc.nextLine() + ")"); System.out.println(sc.hasNextLine() + "(" + sc.nextLine() + ")"); System.out.println(sc.nextLine()); int c = 0; while (sc.hasNext()) { c += sc.next().length(); } System.out.println(c + " " + sc.hasNextLine() + sc.hasNextInt());
    try { sc.next(); } catch (NoSuchElementException e) { System.out.println(e); } try { sc.nextLine(); } catch (NoSuchElementException e) { System.out.println(e); }
    Scanner t = new Scanner("4 five\n6"); System.out.println(t.nextInt() + t.next() + t.nextInt() + t.hasNext());
    BufferedReader br = new BufferedReader(new InputStreamReader(System.in)); System.out.println(br.readLine());
    StringTokenizer st = new StringTokenizer("a,b;;c d", ",;"); System.out.println(st.countTokens()); while (st.hasMoreTokens()) System.out.print("<" + st.nextToken() + ">"); System.out.println(); try { st.nextToken(); } catch (NoSuchElementException e) { System.out.println(e.getMessage()); }
    PrintWriter out = new PrintWriter(System.out); out.print(1); out.println(2.0); out.printf("%d-%s%n", 3, "x"); out.print('c'); out.println(); System.out.println("before"); out.flush(); BufferedWriter w = new BufferedWriter(new OutputStreamWriter(System.out)); w.write("w" + 1); w.newLine(); w.write(65); w.append("z").append("y"); w.newLine(); w.flush();
    System.out.println(use()); try (Res a = new Res("a"); Res b = new Res("b")) { System.out.println(a.n + b.n); throw new IllegalStateException("boom"); } catch (IllegalStateException e) { System.out.println(e.getMessage()); }
  }
}
