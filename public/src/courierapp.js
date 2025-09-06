import { state, bus, jget, jpatch } from './shared.js';

customElements.define('courier-app', class extends HTMLElement{
  constructor(){ super(); this.attachShadow({mode:'open'}); this._loaded=false; }
  connectedCallback(){
    if(!this._loaded){
      this._loaded=true;
      bus.addEventListener('auth:login', (e)=>{ if(e.detail.role==='courier') this.init(); });
      bus.addEventListener('auth:logout', ()=>{ if(state.poll){ clearInterval(state.poll); state.poll=null; } this.shadowRoot.innerHTML=''; });
    }
  }

  init(){
    this.render();
    this.loadAvailable();
    this.loadAccepted();

    state.poll = setInterval(()=>{ this.loadAvailable(); this.loadAccepted(); }, 5000);
  }

  render(){
    this.shadowRoot.innerHTML = `
      <style>
        .hidden{display:none!important;}
        .card{border:1px solid #ddd; border-radius:12px; padding:12px; margin:8px 0;}
        .row{display:flex; gap:12px; flex-wrap:wrap; align-items:center; margin:8px 0;}
        .muted{color:#666;} .pill{padding:2px 8px; border-radius:999px; border:1px solid #ddd; font-size:12px;}
        button{cursor:pointer; padding:8px 12px; border-radius:8px; border:1px solid #999; background:#f5f5f5;}
        nav{display:flex; gap:8px; margin-bottom:8px;}
      </style>

      <nav>
        <button data-tab="availableTab">Órdenes disponibles</button>
        <button data-tab="acceptedTab">Mis aceptadas</button>
      </nav>

      <section id="availableTab" class="card">
        <h3>Disponibles (status=ready)</h3>
        <div id="available"></div>
      </section>

      <section id="acceptedTab" class="card hidden">
        <h3>Mis aceptadas</h3>
        <div id="accepted"></div>
      </section>
    `;


    this.shadowRoot.querySelectorAll('nav [data-tab]').forEach(btn=>{
      btn.onclick = ()=>{
        this.shadowRoot.querySelectorAll('section.card').forEach(s=>s.classList.add('hidden'));
        this.shadowRoot.getElementById(btn.dataset.tab).classList.remove('hidden');
      };
    });
  }

  async loadAvailable(){
    const list = await jget('/orders?status=ready');
    const box = this.shadowRoot.getElementById('available'); box.innerHTML='';
    for (const o of list){
      const store = await jget(`/stores/${o.storeId}`);
      const card = document.createElement('div'); card.className='card';
      card.innerHTML = `
        <b>Orden #${o.id}</b> <span class="pill">${o.status}</span>
        <div class="muted">${store.name} · ${o.paymentMethod} · ${o.address}</div>
        <div class="row">
          <button class="accept">Aceptar</button>
          <button class="reject">Rechazar</button>
        </div>
      `;
      card.querySelector('.accept').onclick = async ()=>{
        await jpatch(`/orders/${o.id}`, { status:'assigned', courierId: state.user.id });
        this.loadAvailable(); this.loadAccepted();
      };
      card.querySelector('.reject').onclick = async ()=>{
        await jpatch(`/orders/${o.id}`, { status:'rejected', courierId: null });
        this.loadAvailable();
      };
      box.appendChild(card);
    }
  }

  async loadAccepted(){
    const list = await jget(`/orders?courierId=${state.user.id}&status=assigned`);
    const box = this.shadowRoot.getElementById('accepted'); box.innerHTML='';
    for (const o of list){
      const store = await jget(`/stores/${o.storeId}`);
      const card = document.createElement('div'); card.className='card';
      card.innerHTML = `
        <b>Orden #${o.id}</b> <span class="pill">${o.status}</span>
        <div class="muted">${store.name} · ${o.paymentMethod} · ${o.address}</div>
        <div class="row">
          <button class="finish">Finalizada</button>
        </div>
      `;
      card.querySelector('.finish').onclick = async ()=>{
        await jpatch(`/orders/${o.id}`, { status:'delivered' });
        this.loadAccepted();
      };
      box.appendChild(card);
    }
  }
});
