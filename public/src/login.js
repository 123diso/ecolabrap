import { jget, state, bus } from './shared.js';

customElements.define('auth-component', class extends HTMLElement{
  constructor(){ super(); this.attachShadow({mode:'open'}); }
  connectedCallback(){ this.render(); }

  render(){
    this.shadowRoot.innerHTML = `
      <style>
        .card{ border:1px solid #ddd; border-radius:12px; padding:14px; }
        .row{ display:flex; gap:10px; flex-wrap:wrap; align-items:center; margin-top:8px; }
        input{ padding:8px; border:1px solid #ccc; border-radius:8px; min-width:220px; }
        button{ cursor:pointer; padding:8px 12px; border-radius:8px; border:1px solid #999; background:#f5f5f5; }
        .muted{ color:#666; }
      </style>
      <section class="card">
        <h2>Iniciar sesión</h2>
        <div class="row">
          <input id="email" placeholder="email (ana@demo.com)" />
          <input id="password" type="password" placeholder="password (1234)" />
          <button id="loginBtn">Entrar</button>
        </div>
        <p class="muted">
          Pruebas: ana@demo.com (consumer), admin@tienda.com (storeAdmin), rafa@delivery.com (courier) — pass: 1234
        </p>
      </section>
    `;
    this.shadowRoot.getElementById('loginBtn').onclick = async () => {
      const email = this.shadowRoot.getElementById('email').value.trim();
      const password = this.shadowRoot.getElementById('password').value.trim();
      const users = await jget(`/users?email=${encodeURIComponent(email)}&password=${encodeURIComponent(password)}`);
      if (users.length === 1){
        state.user = users[0];
        bus.dispatchEvent(new CustomEvent('auth:login', { detail: state.user }));
      } else {
        alert('Credenciales inválidas');
      }
    };
  }
});
