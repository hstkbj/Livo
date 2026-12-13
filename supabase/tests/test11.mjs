import { makeDb, as } from './harness.mjs';
const db = await makeDb(new URL('../migrations', import.meta.url).pathname);
let pass = 0, fail = 0;
const ok = (name, cond, extra='') => { cond ? pass++ : fail++; console.log((cond?'PASS ':'FAIL ')+name+(cond?'':'  -> '+extra)); };
const throws = async (name, fn, match) => { try { await fn(); ok(name, false, 'did not throw'); } catch(e){ ok(name, !match || String(e.message).includes(match), e.message); } };
const q = (sql, p=[]) => db.query(sql, p);

// users via auth trigger
const mk = async (email, role, name) => { const r = await q(`insert into auth.users(email, raw_user_meta_data) values ($1, $2) returning id`, [email, JSON.stringify({role, full_name:name})]); return r.rows[0].id; };
const hacker = await mk('h@x.com','admin','Hacker');
const seller = await mk('s@x.com','seller','Vendeur');
const cust = await mk('c@x.com','customer','Client');
const drv = await mk('d@x.com','driver','Livreur');
const drv2 = await mk('d2@x.com','driver','Livreur2');
const root = await mk('root@x.com','customer','Root');
await q(`update profiles set role='superadmin' where id=$1`, [root]); // as service (no uid)

ok('signup with role=admin becomes customer', (await q(`select role from profiles where id=$1`,[hacker])).rows[0].role==='customer');
{ const r = await q(`insert into auth.users(email, raw_user_meta_data) values ('v@x.com', '{"role":"driver","full_name":"V","phone":"+22997000001","vehicle_type":"bicycle"}') returning id`); const pr = (await q(`select phone, vehicle_type, role from profiles where id=$1`,[r.rows[0].id])).rows[0]; ok('phone stored from signup', pr.phone==='+22997000001' && pr.vehicle_type==='bicycle' && pr.role==='driver', JSON.stringify(pr)); const r2 = await q(`insert into auth.users(email, raw_user_meta_data) values ('w@x.com', '{"vehicle_type":"rocket"}') returning id`); ok('invalid vehicle falls back', (await q(`select vehicle_type from profiles where id=$1`,[r2.rows[0].id])).rows[0].vehicle_type==='motorcycle'); }
ok('new driver not approved', (await q(`select is_driver_approved from profiles where id=$1`,[drv])).rows[0].is_driver_approved===false);

await as(db, hacker, async()=>{
  await throws('self-promote to admin blocked', ()=>q(`update profiles set role='admin' where id='${hacker}'`), 'rôle');
  await throws('self-promote superadmin blocked', ()=>q(`update profiles set role='superadmin' where id='${hacker}'`));
  await throws('admin rpc blocked', ()=>q(`select admin_stats()`), 'administration');
  await throws('approve self as driver blocked', ()=>q(`update profiles set is_driver_approved=true where id='${hacker}'`));
  const r = await q(`select count(*)::int n from profiles`); ok('customer sees only own profile', r.rows[0].n===1, r.rows[0].n);
  await q(`update profiles set role='seller' where id='${hacker}'`); ok('customer->seller allowed', true);
  await q(`update profiles set role='customer' where id='${hacker}'`);
});

// seller + store
let storeId, prodId, prod2;
await as(db, seller, async()=>{
  await throws('store active insert blocked', ()=>q(`insert into stores(owner_id,name,slug,status,latitude,longitude) values('${seller}','Boutique','b1','active',6.37,2.39)`));
  const r = await q(`insert into stores(owner_id,name,slug,status,phone,address,latitude,longitude) values('${seller}','Boutique','b1','pending','+22997000000','Cotonou',6.3703,2.3912) returning id`);
  storeId = r.rows[0].id;
  await throws('seller cannot self-activate store', ()=>q(`update stores set status='active' where id='${storeId}'`));
  prodId = (await q(`insert into products(store_id,name,slug,price) values('${storeId}','Riz 5kg','riz',4000) returning id`)).rows[0].id;
  prod2 = (await q(`insert into products(store_id,name,slug,price,in_stock) values('${storeId}','Huile','huile',1500,false) returning id`)).rows[0].id;
});
await as(db, cust, async()=>{
  const r = await q(`select count(*)::int n from products`); ok('products of pending store hidden', r.rows[0].n===0, r.rows[0].n);
  await throws('order on pending store blocked', ()=>q(`select create_order('${storeId}','A','1','addr',null,null,null,'[{"product_id":"${prodId}","quantity":1}]'::jsonb,'cash')`), 'disponible');
});
await as(db, root, async()=>{ await q(`select admin_set_store_status('${storeId}','active')`); });
await as(db, cust, async()=>{
  ok('products visible once active', (await q(`select count(*)::int n from products`)).rows[0].n===2);
  await throws('out of stock blocked', ()=>q(`select create_order('${storeId}','A','1','addr',null,null,null,'[{"product_id":"${prod2}","quantity":1}]'::jsonb,'cash')`), 'disponibles');
  await throws('qty 0 blocked', ()=>q(`select create_order('${storeId}','A','1','addr',null,null,null,'[{"product_id":"${prodId}","quantity":0}]'::jsonb,'cash')`), 'Quantité');
  await throws('direct insert order blocked', ()=>q(`insert into orders(customer_id,store_id,subtotal,total,shipping_name,shipping_phone,shipping_address) values('${cust}','${storeId}',1,1,'a','b','c')`));
  await throws('direct insert delivery blocked', ()=>q(`insert into deliveries(tracking_code,sender_name,sender_phone,pickup_address,delivery_fee) values('X','a','b','c',0)`));
});

let orderId, deliveryId, code;
await as(db, cust, async()=>{
  const r = await q(`select create_order('${storeId}','Jean','+2290','Haie Vive',6.3600,2.4000,'portail bleu','[{"product_id":"${prodId}","quantity":2},{"product_id":"${prodId}","quantity":1}]'::jsonb,'cash') as o`);
  const o = r.rows[0].o; orderId=o.id; deliveryId=o.delivery_id; code=o.tracking_code;
  ok('server computed subtotal 3x4000', Number(o.subtotal)===12000, o.subtotal);
  ok('fee computed server side >=500 and multiple of 50', Number(o.delivery_fee)>=500 && Number(o.delivery_fee)%50===0, o.delivery_fee);
  ok('total = subtotal + fee', Number(o.total)===Number(o.subtotal)+Number(o.delivery_fee));
  ok('status pending', o.status==='pending');
  ok('tracking code format', /^LIV-[A-Z2-9]{7}$/.test(code), code);
  const items = await q(`select quantity from order_items where order_id=$1`,[orderId]); ok('merged duplicate lines', items.rows.length===1 && items.rows[0].quantity===3);
  const d = (await q(`select * from deliveries where order_id=$1`,[orderId])).rows[0]; deliveryId=d.id;
  ok('customer sees own marketplace delivery', d.recipient_id===cust && d.type==='marketplace' && d.status==='pending');
  await throws('customer cannot confirm own order', ()=>q(`select set_order_status('${orderId}','confirmed')`), 'non autorisé');
});
await as(db, seller, async()=>{
  const n = await q(`select count(*)::int n, string_agg(title,'|') t from notifications`); ok('seller notified of new order', /Nouvelle commande/.test(n.rows[0].t), JSON.stringify(n.rows[0]));
  await throws('seller cannot skip to ready', ()=>q(`select set_order_status('${orderId}','ready')`), 'non autorisé');
  await q(`select set_order_status('${orderId}','confirmed')`);
  await q(`select set_order_status('${orderId}','preparing')`);
  await throws('seller cannot mark delivered', ()=>q(`select set_order_status('${orderId}','delivered')`));
  await q(`select set_order_status('${orderId}','ready')`);
  const d = (await q(`select status from deliveries where id='${deliveryId}'`)).rows[0]; ok('ready -> delivery searching_driver (dispatch)', d.status==='searching_driver', d.status);
  const dd = await q(`select o.id, d.status ds, d.driver_id from orders o join deliveries d on d.id=o.delivery_id where o.id='${orderId}'`); ok('seller sees delivery via order', dd.rows.length===1);
});
// drivers
await as(db, root, async()=>{ await q(`select admin_set_driver_approval('${drv}', true)`); await q(`select admin_set_driver_approval('${drv2}', true)`); });
await as(db, hacker, async()=>{ ok('non driver sees no pool', (await q(`select count(*)::int n from deliveries`)).rows[0].n===0); });
await as(db, drv, async()=>{
  await q(`update profiles set driver_status='available' where id='${drv}'`);
  ok('approved driver sees pool', (await q(`select count(*)::int n from deliveries where status='searching_driver'`)).rows[0].n===1);
  const r = await q(`select claim_delivery_by_driver('${deliveryId}','${drv}') r`); ok('driver claims', r.rows[0].r.success===true, JSON.stringify(r.rows[0].r));
  const spoof = await q(`select claim_delivery_by_driver('${deliveryId}','${drv2}') r`); ok('claim for someone else rejected', spoof.rows[0].r.success===false);
  await throws('driver cannot jump to delivered', ()=>q(`select update_delivery_status('${deliveryId}','delivered')`), 'non autorisé');
  await q(`select update_delivery_status('${deliveryId}','driver_arriving')`);
  await q(`select update_delivery_status('${deliveryId}','picked_up')`);
  await db.exec('RESET ROLE'); ok('order synced picked_up', (await db.query(`select status from orders where id='${orderId}'`)).rows[0].status==='picked_up'); await db.exec(`SET ROLE authenticated`);
  await q(`select update_delivery_status('${deliveryId}','in_transit')`);
  await q(`insert into driver_locations(driver_id,delivery_id,latitude,longitude) values('${drv}','${deliveryId}',6.36,2.40)`);
  await throws('direct update delivery blocked', ()=>q(`update deliveries set delivery_fee=0 where id='${deliveryId}'`).then(r=>{ if(r.affectedRows===0) throw new Error('0 rows'); }));
});
await as(db, drv2, async()=>{
  const r = await q(`select claim_delivery_by_driver('${deliveryId}', null) r`); ok('second driver cannot claim', r.rows[0].r.success===false);
  ok('other driver cannot read location', (await q(`select count(*)::int n from driver_locations`)).rows[0].n===0);
  await throws('other driver cannot update status', ()=>q(`select update_delivery_status('${deliveryId}','delivered')`), 'non autorisé');
});
await as(db, hacker, async()=>{ ok('stranger cannot read location', (await q(`select count(*)::int n from driver_locations`)).rows[0].n===0); ok('stranger cannot read deliveries', (await q(`select count(*)::int n from deliveries`)).rows[0].n===0); });
await as(db, cust, async()=>{
  ok('customer sees driver location', (await q(`select count(*)::int n from driver_locations`)).rows[0].n===1);
  ok('customer sees assigned driver profile', (await q(`select count(*)::int n from profiles where id='${drv}'`)).rows[0].n===1);
  ok('customer cannot see other driver', (await q(`select count(*)::int n from profiles where id='${drv2}'`)).rows[0].n===0);
});
await as(db, drv, async()=>{ await q(`select update_delivery_status('${deliveryId}','delivered')`); });
{
  const d = (await q(`select * from deliveries where id='${deliveryId}'`)).rows[0];
  ok('earnings split 85/15', Number(d.platform_fee)===Math.round(d.delivery_fee*0.15) && Number(d.driver_earning)===Number(d.delivery_fee)-Number(d.platform_fee), JSON.stringify([d.platform_fee,d.driver_earning,d.delivery_fee]));
  const o = (await q(`select status, payment_status from orders where id='${orderId}'`)).rows[0]; ok('order delivered + cash marked paid', o.status==='delivered' && o.payment_status==='paid', JSON.stringify(o));
  ok('driver back to available', (await q(`select driver_status from profiles where id='${drv}'`)).rows[0].driver_status==='available');
}
// public tracking
await as(db, null, async()=>{
  const r = await q(`select track_delivery('${code.toLowerCase()}') t`); const t = r.rows[0].t;
  ok('public tracking by code works (case insens.)', t && t.status==='delivered' && t.driver.full_name==='Livreur');
  ok('tracking hides phones of sender/recipient', t.sender_phone===undefined && t.recipient_phone===undefined);
  ok('tracking unknown -> null', (await q(`select track_delivery('LIV-NOPE')t`)).rows[0].t===null);
  await throws('anon cannot read deliveries table', ()=>q(`select * from deliveries`));
  await throws('anon cannot read profiles', ()=>q(`select * from profiles`));
  await throws('anon cannot create order', ()=>q(`select create_order('${storeId}','a','b','c',null,null,null,'[]'::jsonb)`));
  await throws('anon cannot execute notify_user', ()=>q(`select notify_user('${cust}','x','y')`));
  await throws('anon cannot call admin_stats', ()=>q(`select admin_stats()`));
});
await as(db, cust, async()=>{ await throws('authenticated cannot call notify_user', ()=>q(`select notify_user('${seller}','phish','x')`)); await throws('cannot insert notification', ()=>q(`insert into notifications(user_id,title,message) values('${seller}','a','b')`)); });

// direct delivery + recipient flow
let dc;
await as(db, cust, async()=>{
  const r = await q(`select * from create_direct_delivery('Jean','+22990','Akpakpa',6.35,2.43,'Documents',null,null,null,null,null,null,null)`);
  dc = r.rows[0]; ok('direct delivery pending with base fee', dc.status==='pending' && Number(dc.delivery_fee)===500, JSON.stringify([dc.status,dc.delivery_fee]));
});
await as(db, null, async()=>{
  const r = await q(`select claim_delivery_by_recipient('${dc.tracking_code}','Awa','+22991','Fidjrossè',6.36,2.36,null) r`);
  ok('anon recipient claims -> searching_driver with computed fee', r.rows[0].r.status==='searching_driver' && Number(r.rows[0].r.delivery_fee)>500, JSON.stringify(r.rows[0].r));
  await throws('cannot claim twice', ()=>q(`select claim_delivery_by_recipient('${dc.tracking_code}','X','1','Y',null,null,null)`), 'déjà');
});
await as(db, cust, async()=>{
  const r = await q(`select * from update_delivery_status('${dc.id}','cancelled')`); ok('sender can cancel before assignment', r.rows[0].status==='cancelled', JSON.stringify(r.rows[0]));
});

// admin
await as(db, root, async()=>{
  const s = (await q(`select admin_stats() s`)).rows[0].s;
  ok('admin_stats works', s.users===8 && s.deliveries_done===1 && s.series.length===14 && Number(s.platform_revenue)>0, JSON.stringify(s).slice(0,200));
  await throws('admin cannot change own role', ()=>q(`select admin_set_user_role('${root}','customer')`), 'propre rôle');
  await q(`select admin_set_user_role('${seller}','customer')`); ok('superadmin changes role', true);
  await q(`select admin_set_user_role('${seller}','seller')`);
  const a = await q(`select admin_set_user_role('${hacker}','admin')`); ok('superadmin can create admin', true);
});
await as(db, hacker, async()=>{ // now admin
  await throws('admin cannot create superadmin', ()=>q(`select admin_set_user_role('${cust}','superadmin')`), 'superadmin');
  ok('admin sees all profiles', (await q(`select count(*)::int n from profiles`)).rows[0].n===8);
});
// settings
await as(db, cust, async()=>{ const r = await q(`update delivery_settings set base_fee=1`); ok('non admin cannot change settings', (r.affectedRows||0)===0, r.affectedRows); });
await as(db, hacker, async()=>{ const r = await q(`update delivery_settings set base_fee=600, platform_fee_percent=20`); ok('admin changes settings', r.affectedRows===1); });
// payment mobile money flow
let o2;
await as(db, cust, async()=>{ o2 = (await q(`select create_order('${storeId}','J','1','x',null,null,null,'[{"product_id":"${prodId}","quantity":1}]'::jsonb,'mobile_money') o`)).rows[0].o; ok('momo order unpaid', o2.payment_status==='unpaid'); });
await as(db, seller, async()=>{ await throws('seller cannot confirm unpaid momo order', ()=>q(`select set_order_status('${o2.id}','confirmed')`), 'paiement'); });
await db.exec(`update orders set payment_status='paid' where id='${o2.id}'`);
await as(db, seller, async()=>{ await q(`select set_order_status('${o2.id}','confirmed')`); ok('confirmed once paid', true); });
await as(db, cust, async()=>{ await throws('customer cannot cancel after confirm', ()=>q(`select set_order_status('${o2.id}','cancelled')`)); });
await as(db, seller, async()=>{ await q(`select set_order_status('${o2.id}','cancelled')`); });
{ const r = (await q(`select o.payment_status, d.status from orders o join deliveries d on d.id=o.delivery_id where o.id='${o2.id}'`)).rows[0]; ok('cancel -> paid marked refunded + delivery cancelled', r.payment_status==='refunded' && r.status==='cancelled', JSON.stringify(r)); }

console.log(`\n${pass} passed, ${fail} failed`);
process.exit(fail?1:0);
