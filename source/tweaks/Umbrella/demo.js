// Sample notifications for the preview page (docs/preview). The tweak itself never runs this.
{
  const svg = (bg, art) => "data:image/svg+xml," + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128"><defs><linearGradient id="g" x2="0" y2="1"><stop stop-color="${bg[0]}"/><stop offset="1" stop-color="${bg[1]}"/></linearGradient></defs><rect width="128" height="128" fill="url(#g)"/>${art}</svg>`);
  const phone = '<path fill="#fff" d="M43 29c4-2 8-1 10 3l7 13c2 4 1 7-2 10l-6 5c4 9 10 16 20 21l5-6c3-3 6-4 10-2l13 7c4 2 5 6 3 10-4 8-12 13-21 12C58 98 31 70 29 46c0-8 5-14 14-17z"/>';
  const icons = {
    chat: svg(["#5fe27a", "#22b84a"], '<path fill="none" stroke="#fff" stroke-width="8" d="M64 26a38 38 0 1 1-18 71l-19 5 5-18a38 38 0 0 1 32-58z"/><path fill="#fff" d="M46 62h36v7H46zM46 48h36v7H46z"/>'),
    wallet: svg(["#3c3d42", "#232428"], '<rect x="26" y="34" width="76" height="20" rx="6" fill="#f2b13c"/><rect x="26" y="46" width="76" height="20" rx="6" fill="#3f9be8"/><rect x="26" y="57" width="76" height="20" rx="6" fill="#57c785"/><path fill="#4a4b51" d="M26 69h20c5 0 6 10 18 10s13-10 18-10h20v21a7 7 0 0 1-7 7H33a7 7 0 0 1-7-7z"/>'),
    voice: svg(["#ffffff", "#eceaf0"], '<g fill="none" stroke="#ee2e50" stroke-width="9"><circle cx="42" cy="62" r="15"/><circle cx="86" cy="62" r="15"/><path d="M42 77h44"/></g>'),
    phone: svg(["#62e36f", "#1fbf3f"], phone), mail: svg(["#4cb2ff", "#1569ee"], '<rect x="24" y="36" width="80" height="56" rx="10" fill="#fff"/><path d="m28 42 36 29 36-29" fill="none" stroke="#2c86f5" stroke-width="6"/>'),
    message: svg(["#66e874", "#1fc23c"], '<path fill="#fff" d="M64 28c24 0 42 15 42 34S88 96 64 96c-5 0-10-1-14-2-5 4-11 6-18 6 4-4 6-8 6-12-10-6-16-15-16-26 0-19 18-34 42-34z"/>'),
  };
  const now = Date.now(), m = 60e3;
  const list = [
    { id: "1", app: "chat", title: "Theo (Cat Sitter)", lines: ["does Biscuit usually open doors?", "ok he’s on the roof"], time: now - 5e3, count: 3, icon: icons.chat },
    { id: "2", app: "wallet", title: "Hannah requested £6.40", lines: ["“your share of my birthday, no rush :)”"], time: now - 2.2 * m, count: 1, icon: icons.wallet },
    { id: "3", app: "voice", title: "Theo (Cat Sitter)", lines: ["“Don’t worry. But call me.”"], time: now - 4.2 * m, count: 1, icon: icons.voice, wave: true },
    { id: "4", app: "phone", title: "Neighbour Downstairs", lines: ["9 missed calls. He’s in the bath.", "“He’s in my bath. He ran it.”"], time: now - 6.2 * m, times: [12, 10.9, 10.7, 9.2, 8.6, 7.4, 6.2].map(t => now - t * m), count: 9, icon: icons.phone },
  ];
  const mail = { id: "5", app: "mail", title: "Building Manager", bold: "Your cat has a key card now", lines: ["Dear resident, he rides the lift all day and holds the door for people. Please collect him, or pay his rent."], count: 1, icon: icons.mail };
  const sms = { id: "6", app: "message", title: "Mum", lines: ["Why is your cat calling me?"], count: 1, icon: icons.message };
  const send = () => { umbrella.set({ list, total: list.length + 6 }); hosted = false; }; send();
  const late = n => { n.time = Date.now(); list.unshift(n); send(); }; window.demo = { mail: () => late(mail), sms: () => late(sms) };
  let waiting = [mail, sms]; if (!window.manual) setInterval(() => { if (S.open && S.p > .98 && waiting.length && S.time > (S.nextDemo ??= S.time + 4)) { late(waiting.shift()); S.nextDemo = S.time + 7; } }, 500);
}
