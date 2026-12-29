// The phone's JavaScript engine, Hermes, has only some of Intl, but Node has all
// of it. Without the rest here, using it fails in the tests as on the phone.
const inHermes = ['Collator', 'DateTimeFormat', 'NumberFormat'];
for (const name of Object.getOwnPropertyNames(Intl)) {
  if (/^[A-Z]/.test(name) && !inHermes.includes(name)) delete Intl[name];
}
