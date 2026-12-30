import React, { useRef, useState } from 'react';
import { Language, ScreenId, ShopProduct } from '../types';
import { smsHref, waHref } from '../utils/smsReminders';
import { fileToAvatarDataUrl } from '../utils/photo';
import { InfoTip } from '../components/InfoTip';

export interface NewProductInput {
  name: string;
  sellerType: 'group' | 'member';
  sellerName: string;
  sellerPhone?: string;
  kind?: 'product' | 'service';
  costPrice: number;
  salePrice: number;
  stockQty: number;
  unit: string;
  imageUrl?: string;
}

export interface SaleInput {
  productId: string;
  qty: number;
  unitPrice: number;
  buyer: string;
  method: 'cash' | 'momo';
}

interface ShopViewProps {
  products: ShopProduct[];
  boxCashBalance: number;
  onNavigate: (screen: ScreenId) => void;
  onAddProduct: (input: NewProductInput) => string | null;
  onSell: (sale: SaleInput) => string | null;
  onAddExpense: (label: string, amount: number) => string | null;
  language?: Language;
  canManageGroupStock?: boolean;
  currentUserName?: string;
  currentUserPhone?: string;
}

/**
 * Shop / marketplace: group stock (cash-checked) and member businesses.
 * Group profit flows back into the loan fund on every sale.
 */
export const ShopView: React.FC<ShopViewProps> = ({
  products,
  boxCashBalance,
  onNavigate,
  onAddProduct,
  onSell,
  onAddExpense,
  language = 'EN',
  canManageGroupStock = true,
  currentUserName = '',
  currentUserPhone = '',
}) => {
  const [tab, setTab] = useState<'group' | 'member'>(canManageGroupStock ? 'group' : 'member');
  const [showAdd, setShowAdd] = useState(false);
  const [sellId, setSellId] = useState<string | null>(null);
  const [addStep, setAddStep] = useState(0);
  const [form, setForm] = useState({ name: '', sellerName: '', sellerPhone: '', kind: 'product' as 'product' | 'service', costPrice: '', salePrice: '', stockQty: '', unit: 'pcs', imageUrl: '' });
  const [sellForm, setSellForm] = useState({ qty: '1', unitPrice: '', buyer: '', method: 'cash' as 'cash' | 'momo' });
  const [expLabel, setExpLabel] = useState('');
  const [expAmount, setExpAmount] = useState('');
  const [error, setError] = useState<string | null>(null);
  const imageRef = useRef<HTMLInputElement>(null);

  const str = (en: string, lu: string) =>
    language === 'LU' ? lu  : en;

  const visible = products.filter((p) => p.sellerType === tab);
  const sellProduct = products.find((p) => p.id === sellId);

  const submitAdd = () => {
    const err = onAddProduct({
      name: form.name.trim(),
      sellerType: tab,
      sellerName: tab === 'member' ? (form.sellerName.trim() || currentUserName) : form.sellerName.trim(),
      sellerPhone: tab === 'member' ? (form.sellerPhone.trim() || currentUserPhone) : undefined,
      kind: tab === 'member' ? form.kind : 'product',
      costPrice: Math.floor(Number(form.costPrice) || 0),
      salePrice: Math.floor(Number(form.salePrice) || 0),
      stockQty: Math.floor(Number(form.stockQty) || 0),
      unit: form.unit.trim() || (tab === 'member' && form.kind === 'service' ? 'session' : 'pcs'),
      imageUrl: form.imageUrl || undefined,
    });
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setShowAdd(false);
    setForm({ name: '', sellerName: '', sellerPhone: '', kind: 'product', costPrice: '', salePrice: '', stockQty: '', unit: 'pcs', imageUrl: '' });
  };

  const pickImage = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      const imageUrl = await fileToAvatarDataUrl(file);
      setForm((current) => ({ ...current, imageUrl }));
    } catch (e: any) {
      setError(e.message || 'Photo failed.');
    }
  };

  const openAdd = () => {
    // Member listing pre-fills the seller as you — one less thing to type.
    if (tab === 'member' && !form.sellerName && currentUserName) {
      setForm((f) => ({ ...f, sellerName: currentUserName, sellerPhone: currentUserPhone }));
    }
    setAddStep(0);
    setShowAdd(!showAdd);
    setError(null);
  };

  const switchTab = (next: 'group' | 'member') => {
    setTab(next);
    setAddStep(0);
    setError(null);
  };

  const submitSell = () => {
    if (!sellProduct) return;
    const err = onSell({
      productId: sellProduct.id,
      qty: Math.floor(Number(sellForm.qty) || 0),
      unitPrice: Math.floor(Number(sellForm.unitPrice) || sellProduct.salePrice),
      buyer: sellForm.buyer.trim() || 'Walk-in',
      method: sellForm.method,
    });
    if (err) {
      setError(err);
      return;
    }
    setError(null);
    setSellId(null);
    setSellForm({ qty: '1', unitPrice: '', buyer: '', method: 'cash' });
  };

  return (
    <main className="w-full max-w-lg mx-auto px-4 pt-4 pb-14 flex-1 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={() => onNavigate('home')}
            className="w-9 h-9 rounded-lg bg-white border border-[#CBD5E1] flex items-center justify-center text-primary active:scale-95"
            type="button"
          >
            <span className="material-symbols-outlined text-lg">arrow_back</span>
          </button>
          <div>
             <h1 className="font-bold text-primary flex items-center gap-1">{str('Group Shop', 'Edduuka ly’ekibiina')} <InfoTip language={language} label={str('About the shop', 'Ebikwata ku dduuka')}>{str('Products with photos are easier to recognise. Members contact sellers directly; officers manage group stock.', 'Ebintu ebiriko ebifaananyi bitegeerekeka mangu. Bammemba bakwatagana n’abatunzi butereevu; abakungu be balabirira ebintu by’ekibiina.')}</InfoTip></h1>
            <p className="text-xs text-text-muted">{str('Stock, sales & profit back to the loan fund', "Ebintu, ebitundiddwa n’amagoba agadda mu ssente z’amabanja")}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={openAdd}
          className="px-3 py-2 bg-primary text-white rounded-lg text-xs font-bold active:scale-95"
        >
          + {str('Add', 'Yongera')}
        </button>
      </div>

      <div className="flex bg-white p-1 rounded-xl border border-[#CBD5E1] text-xs font-bold">
        {canManageGroupStock && (
          <button type="button" onClick={() => switchTab('group')} className={`flex-1 py-2 rounded-lg transition ${tab === 'group' ? 'bg-primary-container text-white' : 'text-text-muted'}`}>
            {str('Group stock', "Ebintu by’ekibiina")}
          </button>
        )}
        <button type="button" onClick={() => switchTab('member')} className={`flex-1 py-2 rounded-lg transition ${tab === 'member' ? 'bg-primary-container text-white' : 'text-text-muted'}`}>
          {str('Member businesses', "Bizinensi za bammemba")}
        </button>
      </div>

      {showAdd && (
        <section className="bg-white rounded-xl border-2 border-primary p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-primary">
              {tab === 'group' ? str('Buy stock for the group', 'Gulira ekibiina ebintu') : str('List a member business', 'Wandiika bizinensi ya mmemba')}
            </h3>
            <span className="font-mono text-xs font-bold text-text-muted">{addStep + 1}/3</span>
          </div>
          <div className="flex gap-1.5">
            {[0, 1, 2].map((i) => (
              <span key={i} className={`flex-1 h-1.5 rounded-full ${i <= addStep ? 'bg-secondary' : 'bg-border-line'}`} />
            ))}
          </div>

          {/* Step 1: WHAT — name (+ kind for members) */}
          {addStep === 0 && (
            <div className="space-y-2">
              <label className="text-sm font-bold text-primary block">
                {tab === 'member' && form.kind === 'service'
                  ? str('What service do you offer?', 'Okola mulimu ki?')
                  : str('What are you selling?', 'Otunda ki?')}
              </label>
              {tab === 'member' && (
                <div className="flex gap-2">
                  {(['product', 'service'] as const).map((k) => (
                    <button
                      key={k}
                      type="button"
                      onClick={() => setForm({ ...form, kind: k, unit: k === 'service' ? 'session' : 'pcs' })}
                      className={`flex-1 min-h-[48px] rounded-lg text-sm font-bold border ${form.kind === k ? 'bg-primary text-white' : 'bg-white border-border-line'}`}
                    >
                      {k === 'product' ? str('Product', 'Kintu') : str('Service', 'Mulimu')}
                    </button>
                  ))}
                </div>
              )}
              <input
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder={tab === 'member' && form.kind === 'service' ? str('e.g. Tailoring, Bodaboda', 'okugeza: Kutunga, Bodaboda') : str('e.g. Maize flour', 'okugeza: Obuwunga bwa kasooli')}
                className="w-full min-h-[52px] border-2 border-primary rounded-lg px-3 text-base"
              />
              <div className="flex items-center gap-3 rounded-lg border border-dashed border-[#CBD5E1] p-2.5">
                {form.imageUrl ? (
                  <img src={form.imageUrl} alt="Product preview" className="w-14 h-14 rounded-lg object-cover" />
                ) : (
                  <div className="w-14 h-14 rounded-lg bg-[#E8F5EE] text-secondary flex items-center justify-center">
                    <span className="material-symbols-outlined text-2xl">add_a_photo</span>
                  </div>
                )}
                <button
                  type="button"
                  onClick={() => imageRef.current?.click()}
                  className="min-h-[44px] px-3 rounded-lg bg-canvas-bg border border-[#CBD5E1] text-primary text-xs font-bold"
                >
                  {form.imageUrl ? str('Change photo', 'Kyusa ekifaananyi') : str('Add photo', 'Yongerako ekifaananyi')}
                </button>
                <input ref={imageRef} type="file" accept="image/*" capture="environment" className="hidden" onChange={(e) => pickImage(e.target.files?.[0])} />
              </div>
              <button
                type="button"
                disabled={!form.name.trim()}
                onClick={() => setAddStep(1)}
                className="w-full min-h-[52px] bg-primary text-white rounded-lg font-bold text-sm active:scale-[0.99] disabled:opacity-40"
              >
                {str('Next →', 'Weeyongereyo →')}
              </button>
            </div>
          )}

          {/* Step 2: MONEY — price big, quantity stepper, unit chips */}
          {addStep === 1 && (
            <div className="space-y-2">
              <label className="text-sm font-bold text-primary block">
                {str('Price for one?', 'Omuwendo gwa kimu?')}
              </label>
              <div className="flex items-center rounded-lg border-2 border-primary overflow-hidden bg-white">
                <span className="px-3 py-2 text-sm font-bold font-mono text-text-muted bg-canvas-bg">UGX</span>
                <input
                  value={form.salePrice}
                  onChange={(e) => setForm({ ...form, salePrice: e.target.value })}
                  inputMode="numeric"
                  placeholder="10,000"
                  className="flex-1 min-h-[52px] px-3 text-lg font-mono font-bold focus:outline-none"
                />
              </div>
              {tab === 'group' && (
                <div>
                  <label className="text-sm font-bold text-primary block mb-1">
                    {str('What does one cost the group?', 'Kimu kigula kibiina ssente mmeka?')}
                  </label>
                  <div className="flex items-center rounded-lg border border-border-line overflow-hidden bg-white">
                    <span className="px-3 py-2 text-sm font-mono text-text-muted bg-canvas-bg">UGX</span>
                    <input
                      value={form.costPrice}
                      onChange={(e) => setForm({ ...form, costPrice: e.target.value })}
                      inputMode="numeric"
                      placeholder="8,000"
                      className="flex-1 min-h-[52px] px-3 text-base font-mono focus:outline-none"
                    />
                  </div>
                </div>
              )}
              <label className="text-sm font-bold text-primary block pt-1">
                {tab === 'member' && form.kind === 'service'
                  ? str('How many bookings?', 'Abasaba bameka be musobola?')
                  : str('How many are there?', 'Biri bimeka?')}
              </label>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setForm({ ...form, stockQty: String(Math.max(0, (Math.floor(Number(form.stockQty) || 0)) - 1)) })}
                  className="w-12 h-12 rounded-lg bg-canvas-bg border border-border-line font-bold text-xl"
                >
                  −
                </button>
                <span className="font-mono font-bold text-2xl w-12 text-center">
                  {Math.floor(Number(form.stockQty) || 0)}
                </span>
                <button
                  type="button"
                  onClick={() => setForm({ ...form, stockQty: String((Math.floor(Number(form.stockQty) || 0)) + 1) })}
                  className="w-12 h-12 rounded-lg bg-primary text-white font-bold text-xl"
                >
                  +
                </button>
                <div className="flex gap-1.5 flex-1 flex-wrap">
                  {['pcs', 'kg', 'litre', 'session'].map((u) => (
                    <button
                      key={u}
                      type="button"
                      onClick={() => setForm({ ...form, unit: u })}
                      className={`px-2.5 py-1.5 rounded-lg text-xs font-bold border ${form.unit === u || (u === 'pcs' && !form.unit) ? 'bg-primary text-white' : 'bg-white border-border-line'}`}
                    >
                      {u}
                    </button>
                  ))}
                </div>
              </div>
              {tab === 'group' && (
                <p className="text-xs text-text-muted">
                  {str('Cash in box:', 'Ssente mu ebokisi:')} <span className="font-mono font-bold">UGX {boxCashBalance.toLocaleString()}</span>
                </p>
              )}
              {error && <p className="text-xs font-bold text-[#B91C1C]">{error}</p>}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAddStep(0)}
                  className="px-4 min-h-[52px] rounded-lg font-bold text-sm bg-canvas-bg border border-border-line active:scale-[0.99]"
                >
                  ←
                </button>
                <button
                  type="button"
                  disabled={!(Math.floor(Number(form.salePrice) || 0) > 0 && Math.floor(Number(form.stockQty) || 0) > 0)}
                  onClick={() => setAddStep(2)}
                  className="flex-1 min-h-[52px] bg-primary text-white rounded-lg font-bold text-sm active:scale-[0.99] disabled:opacity-40"
                >
                  {str('Next →', 'Weeyongereyo →')}
                </button>
              </div>
            </div>
          )}

          {/* Step 3: WHO + DONE — seller confirm (members) or buy summary (group) */}
          {addStep === 2 && (
            <div className="space-y-2">
              {tab === 'member' ? (
                <>
                  <label className="text-sm font-bold text-primary block">
                    {str('Who should buyers call?', 'Abagula bakubire ku nnamba ki?')}
                  </label>
                  <input
                    value={form.sellerName}
                    onChange={(e) => setForm({ ...form, sellerName: e.target.value })}
                    placeholder={str('Your name', 'Erinnya lyo')}
                    className="w-full min-h-[52px] border border-border-line rounded-lg px-3 text-base"
                  />
                  <input
                    value={form.sellerPhone}
                    onChange={(e) => setForm({ ...form, sellerPhone: e.target.value })}
                    inputMode="tel"
                    placeholder="07XX XXX XXX"
                    className="w-full min-h-[52px] border border-border-line rounded-lg px-3 text-base font-mono"
                  />
                </>
              ) : (
                <div className="p-3 bg-canvas-bg rounded-lg border border-border-line text-sm">
                  <p className="font-bold text-primary">{form.name || '—'}</p>
                  <p className="font-mono text-text-muted">
                    UGX {Math.floor(Number(form.salePrice) || 0).toLocaleString()} × {Math.floor(Number(form.stockQty) || 0)} = UGX {(Math.floor(Number(form.salePrice) || 0) * Math.floor(Number(form.stockQty) || 0)).toLocaleString()}
                  </p>
                  <p className="text-xs text-text-muted mt-0.5">
                    {str('Comes from box cash', 'Ziva mu ssente z’omu ebokisi')}
                  </p>
                </div>
              )}
              {error && <p className="text-xs font-bold text-[#B91C1C]">{error}</p>}
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setAddStep(1)}
                  className="px-4 min-h-[52px] rounded-lg font-bold text-sm bg-canvas-bg border border-border-line active:scale-[0.99]"
                >
                  ←
                </button>
                <button
                  type="button"
                  onClick={submitAdd}
                  className="flex-1 min-h-[52px] bg-secondary text-white rounded-lg font-bold text-sm active:scale-[0.99]"
                >
                  {tab === 'group' ? str('Buy stock from box cash', 'Gula ng’okozesa ssente z’ebokisi') : str('List business', 'Wandiika')}
                </button>
              </div>
            </div>
          )}
        </section>
      )}

      {visible.length === 0 && (
        <div className="bg-[#FFF8E1] border-2 border-[#EAB308] rounded-xl p-4 text-center space-y-2">
          <p className="text-xs font-bold text-primary">
            {tab === 'member'
              ? str('No ventures yet — be the first! List your produce, tailoring, bodaboda, salon…', 'Tewannabaawo bizinensi — ba asooka! Teeka by’olima, obutunzi, bodaboda, saluuni…')
              : str('Nothing here yet. Add the first product above.', 'Tewannabaawo kintu. Yongerako ekisooka waggulu.')}
          </p>
          <p className="text-[11px] text-text-muted">
            {tab === 'member' && str('When neighbours buy from you, the whole group grows.', 'Baliraanwa bwe bakuguleko, ekibiina kyonna kikula.')}
          </p>
        </div>
      )}

      {visible.map((p) => (
        <div key={p.id} className="bg-white rounded-xl border border-border-line p-3.5 space-y-2">
          <div className="flex items-start gap-3">
            {p.imageUrl ? (
              <img src={p.imageUrl} alt={p.name} className="w-16 h-16 rounded-lg object-cover shrink-0" />
            ) : (
              <div className="w-16 h-16 rounded-lg bg-[#E8F5EE] text-secondary flex items-center justify-center shrink-0">
                <span className="material-symbols-outlined text-2xl">storefront</span>
              </div>
            )}
            <div className="flex items-center justify-between gap-3 flex-1 min-w-0">
          <div className="min-w-0">
            <p className="text-xs font-bold text-primary truncate">
              {p.name}
              {p.sellerType === 'member' && p.kind === 'service' && (
                <span className="ml-1.5 px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-bold">{str('SERVICE', 'MULIMU')}</span>
              )}
            </p>
            <p className="text-[11px] text-text-muted">
              {p.sellerType === 'member' && p.sellerName ? `${p.sellerName} · ` : ''}
              {str('Price', 'Omuwendo')} <span className="font-mono font-bold">{p.salePrice.toLocaleString()}</span>/{p.unit}
            </p>
            <p className="text-[11px] font-mono text-text-muted">
              {p.kind === 'service' ? str('Slots:', 'Ebifo:') : str('Stock:', 'Ebisigaddewo:')} {p.stockQty} · {str('Sold:', 'Ebitundiddwa:')} {p.soldQty}
            </p>
          </div>
          {canManageGroupStock && (
            <button
              type="button"
              disabled={p.stockQty <= 0}
              onClick={() => { setSellId(p.id); setSellForm({ qty: '1', unitPrice: String(p.salePrice), buyer: '', method: 'cash' }); }}
              className="shrink-0 px-3.5 py-2.5 bg-secondary text-white rounded-lg text-xs font-bold disabled:opacity-40 active:scale-95"
            >
              {str('Sell', 'Tunda')}
            </button>
          )}
          </div>
        </div>
          {tab === 'member' && p.sellerName !== currentUserName && !!p.sellerPhone && p.stockQty > 0 && (
            <div className="grid grid-cols-2 gap-1.5">
              <a
                href={smsHref(p.sellerPhone || '', `${str('Hi', 'Wasuze otya')} ${p.sellerName || ''}, ${str(`I'm interested in ${p.name} at UGX ${p.salePrice.toLocaleString()}. Still available?`, `Njagala ${p.name} ku UGX ${p.salePrice.toLocaleString()}. Kikyaliwo?`)}`)}
                className="py-2 bg-primary-container text-white rounded-lg font-bold text-[11px] flex items-center justify-center gap-1 active:scale-95"
              >
                <span className="material-symbols-outlined text-[16px]">sms</span> {str('Ask to buy', 'Saba okugula')}
              </a>
              <a
                href={waHref(p.sellerPhone || '', `${str('Hi', 'Wasuze otya')} ${p.sellerName || ''}, ${str(`I'm interested in ${p.name} at UGX ${p.salePrice.toLocaleString()}. Still available?`, `Njagala ${p.name} ku UGX ${p.salePrice.toLocaleString()}. Kikyaliwo?`)}`)}
                target="_blank"
                rel="noreferrer"
                className="py-2 bg-secondary text-white rounded-lg font-bold text-[11px] flex items-center justify-center gap-1 active:scale-95"
              >
                <span className="material-symbols-outlined text-[16px]">chat</span> WhatsApp
              </a>
            </div>
          )}
        </div>
      ))}

      {sellProduct && (
        <section className="bg-white rounded-xl border-2 border-primary p-4 space-y-2">
          <h3 className="text-xs font-bold text-primary uppercase tracking-wider">
            {str('Sell', 'Tunda')} {sellProduct.name}
          </h3>
          <div className="grid grid-cols-2 gap-2">
            <input value={sellForm.qty} onChange={(e) => setSellForm({ ...sellForm, qty: e.target.value })} inputMode="numeric" placeholder={str('Qty', 'Omuwendo')} className="min-h-[44px] border border-border-line rounded-lg px-3 text-sm font-mono" />
            <input value={sellForm.unitPrice} onChange={(e) => setSellForm({ ...sellForm, unitPrice: e.target.value })} inputMode="numeric" placeholder={str('Unit price', 'Omuwendo')} className="min-h-[44px] border border-border-line rounded-lg px-3 text-sm font-mono" />
          </div>
          <input value={sellForm.buyer} onChange={(e) => setSellForm({ ...sellForm, buyer: e.target.value })} placeholder={str('Buyer name (optional)', 'Erinnya ly’aguze (si lya buwaze)')} className="w-full min-h-[44px] border border-border-line rounded-lg px-3 text-sm" />
          <div className="flex gap-2">
            {(['cash', 'momo'] as const).map((m) => (
              <button key={m} type="button" onClick={() => setSellForm({ ...sellForm, method: m })} className={`flex-1 min-h-[44px] rounded-lg text-xs font-bold border ${sellForm.method === m ? 'bg-primary text-white' : 'bg-white border-border-line'}`}>
                {m === 'cash' ? str('Cash', 'Ssente enkalu') : 'MoMo'}
              </button>
            ))}
          </div>
          <div className="flex gap-2">
            <button type="button" onClick={submitSell} className="flex-1 min-h-[48px] bg-secondary text-white rounded-lg font-bold text-sm active:scale-[0.99]">
              {str('Confirm sale', 'Kakasa okutunda')}
            </button>
            <button type="button" onClick={() => setSellId(null)} className="px-4 min-h-[48px] bg-canvas-bg border border-border-line rounded-lg text-xs font-bold">
              {str('Cancel', 'Sazaamu')}
            </button>
          </div>
        </section>
      )}

      {canManageGroupStock && tab === 'group' && (
        <section className="bg-white rounded-xl border border-border-line p-4 space-y-2">
          <h3 className="text-xs font-bold text-primary uppercase tracking-wider">{str('Shop expense', 'Ssente ezisaasaanyiziddwa')}</h3>
          <div className="flex gap-2">
            <input value={expLabel} onChange={(e) => setExpLabel(e.target.value)} placeholder={str('What for? (e.g. transport)', 'Za ki? (okugeza: ntambula)')} className="flex-[2] min-w-0 min-h-[44px] border border-border-line rounded-lg px-3 text-sm" />
            <input value={expAmount} onChange={(e) => setExpAmount(e.target.value)} inputMode="numeric" placeholder="UGX" className="flex-1 min-w-0 min-h-[44px] border border-border-line rounded-lg px-3 text-sm font-mono" />
          </div>
           {error && <p className="text-xs font-bold text-[#B91C1C]">{error}</p>}
           <button
             type="button"
             onClick={() => {
               const amt = Math.floor(Number(expAmount) || 0);
               if (!expLabel.trim() || amt <= 0) {
                 setError('Enter what the expense was for and its amount.');
                 return;
               }
               const expenseError = onAddExpense(expLabel.trim(), amt);
               if (expenseError) {
                 setError(expenseError);
                 return;
               }
               setError(null);
               setExpLabel('');
               setExpAmount('');
            }}
            className="w-full min-h-[44px] bg-white border border-[#CBD5E1] rounded-lg text-xs font-bold text-primary active:scale-[0.99]"
          >
            {str('Record expense from box cash', 'Wandiika ssente eziggiddwa mu ebokisi')}
          </button>
        </section>
      )}
    </main>
  );
};
