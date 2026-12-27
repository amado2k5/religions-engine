// The search field at the head of a page. Its input has no `name`: without a script the form sends no words to the host and leads to the lists on the search
// page. With a script the words go behind the sign "#", which a browser keeps to itself.
export function init(form) {
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const words = form.querySelector('input').value.trim();
    const page = new URL(form.action, location.href).pathname;
    location.assign(words ? `${page}#q=${encodeURIComponent(words)}` : page);
  });
}
