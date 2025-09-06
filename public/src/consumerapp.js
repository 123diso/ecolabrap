import { state, bus, jget, jpost, jpatch, formatPrice } from './shared.js';

customElements.define('consumer-app', class extends HTMLElement{
  constructor(){ super(); this.attachShadow({mode:'open'}); this._loaded=false; }
  connectedCallback(){
    if (!this._loaded){
      this._loaded = true;
      bus.addEventListener('auth:login', (e)=>{ if(e.detail.role==='consumer') this.init(); });
      bus.addEventListener('auth:logout', ()=> this.shadowRoot.innerHTML = '');
    }
  }

  async init(){
    this.render();
    this.loadStores();
    this.renderCart();
    this.loadMyOrders();
  }

  render(){
    this.shadowRoot.innerHTML = `
      <style>
        .hidden{display:none!important;}
        .card{border:1px solid #ddd; border-radius:12px; padding:12px; margin:8px 0;}
        .row{display:flex; gap:12px; flex-wrap:wrap; align-items:center; margin:8px 0;}
        .muted{color:#666;} .pill{padding:2px 8px; border-radius:999px; border:1px solid #ddd; font-size:12px;}
        button{cursor:pointer; padding:8px 12px; border-radius:8px; border:1px solid #999; background:#f5f5f5;}
        input,select{padding:8px; border:1px solid #ccc; border-radius:8px; min-width:200px;}
        nav{display:flex; gap:8px; margin-bottom:8px;}
      </style>

      <nav>
        <button data-tab="storesTab">Tiendas</button>
        <button data-tab="cartTab">Carrito</button>
        <button data-tab="myOrdersTab">Mis órdenes</button>
      </nav>

      <section id="storesTab" class="card">
        <h3>Tiendas</h3>
        <div id="storesList"></div>
        <div id="storeDetail" class="hidden">
          <h4 id="storeName"></h4>
          <span id="storeOpen" class="pill"></span>
          <p id="storeDesc" class="muted"></p>
          <h4>Productos</h4>
          <div id="productsList"></div>
        </div>
      </section>

      <section id="cartTab" class="card hidden">
        <h3>Carrito</h3>
        <div id="cartItems"></div>
        <div id="checkoutArea" class="hidden">
          <div class="row">
            <select id="paymentMethod"><option value="cash">Efectivo</option><option value="card">Tarjeta</option></select>
            <input id="address" placeholder="Dirección de entrega" />
            <button id="createOrderBtn">Crear orden</button>
          </div>
          <p id="cartTotal" class="muted"></p>
        </div>
      </section>

      <section id="myOrdersTab" class="card hidden">
        <h3>Mis órdenes</h3>
        <div id="myOrdersList"></div>
      </section>
    `;


    this.shadowRoot.querySelectorAll('nav [data-tab]').forEach(btn=>{
      btn.onclick = ()=>{
        this.shadowRoot.querySelectorAll('section.card').forEach(s=>s.classList.add('hidden'));
        this.shadowRoot.getElementById(btn.dataset.tab).classList.remove('hidden');
      };
    });


    this.shadowRoot.getElementById('createOrderBtn').onclick = ()=> this.createOrder();
  }

  async loadStores(){
    const stores = await jget('/stores');
    const list = this.shadowRoot.getElementById('storesList'); list.innerHTML='';
    stores.forEach(s=>{
      const div = document.createElement('div'); div.className='card';
      div.innerHTML = `<b>${s.name}</b> <span class="pill">${s.open?'Abierta':'Cerrada'}</span>
        <p class="muted">${s.description??''}</p>
        <button>Ver detalle</button>`;
      div.querySelector('button').onclick = ()=> this.openStoreDetail(s);
      list.appendChild(div);
    });
  }

  async openStoreDetail(store){
    this.shadowRoot.getElementById('storeName').textContent = store.name;
    this.shadowRoot.getElementById('storeOpen').textContent = store.open?'Abierta':'Cerrada';
    this.shadowRoot.getElementById('storeDesc').textContent = store.description??'';
    this.shadowRoot.getElementById('storeDetail').classList.remove('hidden');

    const products = await jget(`/products?storeId=${store.id}`);
    const wrap = this.shadowRoot.getElementById('productsList'); wrap.innerHTML='';
    products.forEach(p=>{
      const row = document.createElement('div'); row.className='row';
      row.innerHTML = `
        <span>${p.name}</span>
        <span class="muted">${formatPrice(p.price)}</span>
        <input type="number" min="1" value="1" style="width:70px" />
        <button>Añadir</button>`;
      const qty = row.querySelector('input');
      row.querySelector('button').onclick = ()=> this.addToCart(p, Number(qty.value||1));
      wrap.appendChild(row);
    });
  }

  addToCart(product, qty=1){
    const i = state.cart.findIndex(x=>x.product.id===product.id);
    if (i>=0) state.cart[i].qty += qty; else state.cart.push({product, qty});
    this.renderCart();
    alert('Producto añadido al carrito');
  }

  renderCart(){
    const box = this.shadowRoot.getElementById('cartItems'); box.innerHTML='';
    let total=0;
    state.cart.forEach((item, idx)=>{
      const sub = item.qty*Number(item.product.price); total+=sub;
      const row = document.createElement('div'); row.className='row';
      row.innerHTML = `<span>${item.product.name} x ${item.qty}</span>
                        <span class="muted">${formatPrice(sub)}</span>
                        <button>Quitar</button>`;
      row.querySelector('button').onclick = ()=>{ state.cart.splice(idx,1); this.renderCart(); };
      box.appendChild(row);
    });
    const has = state.cart.length>0;
    this.shadowRoot.getElementById('checkoutArea').classList.toggle('hidden', !has);
    this.shadowRoot.getElementById('cartTotal').textContent = has? `Total: ${formatPrice(total)}` : '';
  }

  async createOrder(){
    if (!state.cart.length) return;
    const paymentMethod = this.shadowRoot.getElementById('paymentMethod').value;
    const address = this.shadowRoot.getElementById('address').value.trim();
    const storeId = state.cart[0].product.storeId;

    const order = await jpost('/orders', {
      userId: state.user.id,
      storeId,
      items: state.cart.map(i=>({productId:i.product.id, qty:i.qty})),
      status: 'ready',
      paymentMethod, address, courierId: null
    });

    state.cart = [];
    this.renderCart();
    this.prependMyOrder(order);
    alert('Orden creada #'+order.id);
  }

  async loadMyOrders(){
    const orders = await jget(`/orders?userId=${state.user.id}`);
    const box = this.shadowRoot.getElementById('myOrdersList'); box.innerHTML='';
    for (const o of orders) box.appendChild(await this.renderOrderCard(o));
  }

  prependMyOrder(order){
    const box = this.shadowRoot.getElementById('myOrdersList');
    this.renderOrderCard(order).then(node=> box.prepend(node));
  }

  async renderOrderCard(o){
    const store = await jget(`/stores/${o.storeId}`);
    const div = document.createElement('div'); div.className='card';
    div.innerHTML = `
      <b>Orden #${o.id}</b> <span class="pill">${o.status}</span>
      <div class="muted">${store.name} · ${o.paymentMethod} · ${o.address}</div>
      <div>${o.items.map(it=>`${it.productId} x ${it.qty}`).join(', ')}</div>
      <div class="row actions"></div>
    `;

    if (o.status==='ready' || o.status==='assigned'){
      const btn = document.createElement('button'); btn.textContent='Cancelar';
      btn.onclick = async ()=>{
        if (!confirm('¿Cancelar esta orden?')) return;
        await jpatch(`/orders/${o.id}`, { status: 'cancelled' });
        div.remove();
      };
      div.querySelector('.actions').appendChild(btn);
    }
    return div;
  }
});



