const $ = s => document.querySelector(s), $$ = s => document.querySelectorAll(s);
const versions = [['1.20.1','Forge'],['1.20.1','Fabric'],['1.19.4','Forge'],['1.18.2','Fabric']];
const select = $('#version'), ram = $('#ram');
const id = () => select.value;

versions.forEach(([v, l]) => select.add(new Option(`${v} (${l})`, `${v}-${l}`)));
$$('.cards').forEach(box => versions.forEach(([v, l]) => {
  const b = document.createElement('button');
  b.className = 'ver';
  b.dataset.id = `${v}-${l}`;
  b.innerHTML = `<span class="cube"></span><span><b>${v}</b><br>(${l})</span>`;
  b.onclick = () => choose(b.dataset.id);
  box.append(b);
}));

async function refresh() {
  const mods = await api.mods(id());
  $('#count').textContent = mods.length ? `Установлено: ${mods.length}` : 'Модов пока нет';
  $('#list').replaceChildren(...mods.map(m => Object.assign(document.createElement('li'), { textContent: m })));
}
function choose(value) {
  select.value = value;
  localStorage.version = value;
  $$('.ver').forEach(b => b.classList.toggle('on', b.dataset.id === value));
  refresh();
}
select.onchange = () => choose(id());
choose(localStorage.version || '1.20.1-Forge');
ram.value = localStorage.ram || '4';
ram.onchange = () => localStorage.ram = ram.value;

$$('[data-p]').forEach(b => b.onclick = () => {
  $$('.page').forEach(p => p.classList.toggle('on', p.id === b.dataset.p));
  $$('nav button').forEach(n => n.classList.toggle('on', n.dataset.p === b.dataset.p));
  refresh();
});
$$('[data-w]').forEach(b => b.onclick = () => api.window(b.dataset.w));
$('#open').onclick = () => api.openMods(id());
$('#login').onclick = async () => {
  try {
    const name = await api.login();
    $$('.nick').forEach(e => e.textContent = name);
  } catch (e) { $('p.nick').textContent = 'Не удалось войти: ' + e.message; }
};
$('#play').onclick = async () => {
  const [mc, loader] = id().split('-');
  $('#play').disabled = true;
  await api.play({ mc, loader, ram: ram.value });
  $('#play').disabled = false;
};
api.onStatus(t => $('#status').textContent = t);
const net = () => $('#net').textContent = navigator.onLine ? '🟢 Интернет: есть' : '🔴 Интернет: нет';
addEventListener('online', net);
addEventListener('offline', net);
net();
