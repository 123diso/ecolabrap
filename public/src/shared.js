
export const API = 'http://localhost:3001';

export const state = {
    user: null,          
    cart: [],            
    poll: null         
};

export const bus = new EventTarget();


export async function jget(path){ const r = await fetch(API+path); return r.json(); }
export async function jpost(path, body){
    const r = await fetch(API+path, { method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)});
    return r.json();
    }
    export async function jpatch(path, body){
    const r = await fetch(API+path, { method:'PATCH', headers:{'Content-Type':'application/json'}, body:JSON.stringify(body)});
    return r.json();
    }
    export async function jdel(path){ await fetch(API+path, { method:'DELETE' }); return true; }

    export function formatPrice(n){ return '$' + Number(n).toFixed(2); }

    export function logout(){
        
    if (state.poll){ clearInterval(state.poll); state.poll = null; }
    state.user = null;
    state.cart = [];
    bus.dispatchEvent(new CustomEvent('auth:logout'));
}
