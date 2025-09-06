import { state, bus, jget, jpost, jpatch, jdel, formatPrice } from './shared.js';

customElements.define('store-admin-app', class extends HTMLElement{
  constructor(){ super(); this.attachShadow({mode:'open'}); this._loaded=false; this.myStore=null; }
  connectedCallback(){
    if(!this._loaded){
      this._loaded=true;
      bus.addEventListener('auth:login', (e)=>{ if(e.detail.role==='storeAdmin') this.init(); });
      bus.addEventListener('auth:logout', ()=> this.shadowRoot.innerHTML='');
    }
  }

  async init(){
    this.render();
    this.myStore = state.user.storeId ? await jget(`/stores/${state.user.storeId}`) : null;
    this.renderStoreInfo();
    this.loadProducts();
  }

  render(){
    this.shadowRoot.innerHTML = `
      <style>
        .hidden{display:none!important;}
        .card{border:1px solid #ddd; border-radius:12px; padding:12px; margin:8px 0;}
        .row{display:flex; gap:12px; flex-wrap:wrap; align-items:center; margin:8px 0;}
        .muted{color:#666;} .pill{padding:2px 8px; border-radius:999px; border:1px solid #ddd; font-size:12px;}
        button{cursor:pointer; padding:8px 12px; border-radius:8px; border:1px solid #999; background:#f5f5f5;}
        input{padding:8px; border:1px solid #ccc; border-radius:8px;}
        nav{display:flex; gap:8px; margin-bottom:8px;}
      </style>

      <nav>
        <button data-tab="storeInfoTab">Mi tienda</button>
        <button data-tab="newProductTab">Nuevo producto</button>
      </nav>

      <section id="storeInfoTab" class="card">
        <h3>Información de la tienda</h3>
        <div id="adminStoreInfo">Cargando…</div>
        <button id="toggleOpenBtn" disabled>Cargando…</button>
      </section>

      <section id="newProductTab" class="card hidden">
        <h3>Productos</h3>
        <div class="row">
          <input id="pName" placeholder="Nombre" />
          <input id="pPrice" type="number" step="0.01" placeholder="Precio" />
          <button id="createProductBtn">Guardar</button>
        </div>
        <div id="adminProducts"></div>
      </section>
    `;

    this.shadowRoot.querySelectorAll('nav [data-tab]').forEach(btn=>{
      btn.onclick = ()=>{
        this.shadowRoot.querySelectorAll('section.card').forEach(s=>s.classList.add('hidden'));
        this.shadowRoot.getElementById(btn.dataset.tab).classList.remove('hidden');
      };
    });

    this.shadowRoot.getElementById('createProductBtn').onclick = ()=> this.createProduct();
    this.shadowRoot.getElementById('toggleOpenBtn').onclick = ()=> this.toggleOpen();
  }

  renderStoreInfo(){
    const box = this.shadowRoot.getElementById('adminStoreInfo');
    const btn = this.shadowRoot.getElementById('toggleOpenBtn');
    if(!this.myStore){ box.textContent='No tienes una tienda asociada.'; btn.disabled=true; return; }
    box.innerHTML = `<b>${this.myStore.name}</b>
      <span class="pill">${this.myStore.open?'Abierta':'Cerrada'}</span>
      <p class="muted">${this.myStore.description??''}</p>`;
    btn.textContent = this.myStore.open ? 'Cerrar tienda' : 'Abrir tienda';
    btn.disabled = false;
  }

  async toggleOpen(){
    this.myStore = await jpatch(`/stores/${this.myStore.id}`, { open: !this.myStore.open });
    this.renderStoreInfo();
  }

  async loadProducts(){
    if(!this.myStore) return;
    const list = await jget(`/products?storeId=${this.myStore.id}`);
    const box = this.shadowRoot.getElementById('adminProducts'); box.innerHTML='';
    list.forEach(p=> this.appendProductRow(p, box));
  }

  async createProduct(){
    const name = this.shadowRoot.getElementById('pName').value.trim();
    const price = Number(this.shadowRoot.getElementById('pPrice').value);
    if(!name || !price){ alert('Completa nombre y precio'); return; }
    const newP = await jpost('/products', { storeId:this.myStore.id, name, price });
    this.shadowRoot.getElementById('pName').value='';
    this.shadowRoot.getElementById('pPrice').value='';
    this.appendProductRow(newP, this.shadowRoot.getElementById('adminProducts'), true);
  }

  appendProductRow(p, box, prepend=false){
    const row = document.createElement('div'); row.className='row';
    row.innerHTML = `
      <span>${p.name}</span>
      <span class="muted">${formatPrice(p.price)}</span>
      <button class="remove">Quitar producto</button>
    `;
    row.querySelector('.remove').onclick = async ()=>{
      if (!confirm(`¿Eliminar "${p.name}"?`)) return;
      await jdel(`/products/${p.id}`);
      row.remove();
    };
    prepend ? box.prepend(row) : box.appendChild(row);
  }
});
