// Browsers, Node and React Native all have these, but the ES library does not
// describe them.
declare function setTimeout(callback: () => void, delay?: number): Timer;
declare function clearTimeout(timer: Timer | undefined): void;
interface Timer {
  readonly __timer: unique symbol;
}
