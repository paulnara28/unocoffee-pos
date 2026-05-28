/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from "react";
import { Product, Order, OrderItemSnapshot } from "../types";
import { formatRupiah, saveStoredProducts, saveStoredOrders } from "../data";
import { 
  Search, Trash2, ShoppingCart, CreditCard, Wallet, RotateCcw, 
  ChevronRight, CheckCircle, AlertTriangle, LogOut, Check, ArrowRight
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface KasirViewProps {
  products: Product[];
  orders: Order[];
  onProductsUpdate: (updatedProducts: Product[]) => void;
  onOrdersUpdate: (updatedOrders: Order[]) => void;
  onLogout: () => void;
  currentCashierName: string;
}

interface CartItem {
  product: Product;
  quantity: number;
}

export default function KasirView({
  products,
  orders,
  onProductsUpdate,
  onOrdersUpdate,
  onLogout,
  currentCashierName,
}: KasirViewProps) {
  // Local state
  const [searchQuery, setSearchQuery] = useState("");
  const [cart, setCart] = useState<CartItem[]>([]);
  const [paymentMethod, setPaymentMethod] = useState<"Cash" | "QRIS" | "Campuran">("Cash");
  const [cashAmount, setCashAmount] = useState<string>("");
  const [checkoutResult, setCheckoutResult] = useState<Order | null>(null);
  const [receiptPrinted, setReceiptPrinted] = useState<boolean>(false);
  const [activeMobileTab, setActiveMobileTab] = useState<"menu" | "cart">("menu");
  const [whatsappNumber, setWhatsappNumber] = useState("");
  const [alertInfo, setAlertInfo] = useState<{ message: string; type: "error" | "success" | "info" } | null>(null);
  const [checkoutModal, setCheckoutModal] = useState<{
    type: "warning" | "confirm";
    title: string;
    message: string;
    confirmText?: string;
    cancelText?: string;
    details?: {
      label: string;
      value: string;
      isHighlighted?: boolean;
    }[];
    onConfirm?: () => void;
  } | null>(null);

  const showAlert = (message: string, type: "error" | "success" | "info" = "error") => {
    setAlertInfo({ message, type });
  };

  // Auto-dismiss alert notification
  React.useEffect(() => {
    if (!alertInfo) return;
    const timer = setTimeout(() => {
      setAlertInfo(null);
    }, 4500);
    return () => clearTimeout(timer);
  }, [alertInfo]);

  // Filter out soft-deleted products
  const activeProducts = useMemo(() => {
    return products.filter((p) => !p.deleted);
  }, [products]);

  // Search filter
  const filteredProducts = useMemo(() => {
    if (!searchQuery.trim()) return activeProducts;
    const query = searchQuery.toLowerCase().trim();
    return activeProducts.filter(
      (p) => p.kode.toLowerCase().includes(query) || p.nama.toLowerCase().includes(query)
    );
  }, [activeProducts, searchQuery]);

  // Calculations for active cart
  const cartTotals = useMemo(() => {
    let totalHarga = 0;
    let totalHpp = 0;
    cart.forEach((item) => {
      totalHarga += item.product.hargaJual * item.quantity;
      totalHpp += item.product.hpp * item.quantity;
    });
    return { totalHarga, totalHpp };
  }, [cart]);

  // Handle Cash paid change due
  const changeDue = useMemo(() => {
    if (paymentMethod !== "Cash") return 0;
    const cash = parseFloat(cashAmount) || 0;
    const diff = cash - cartTotals.totalHarga;
    return diff > 0 ? diff : 0;
  }, [cashAmount, paymentMethod, cartTotals.totalHarga]);

  // Add product to cart
  const addToCart = (product: Product) => {
    if (product.stok <= 0) return; // out of stock

    const existing = cart.find((item) => item.product.kode === product.kode);
    if (existing) {
      if (existing.quantity >= product.stok) {
        showAlert(`Maaf, stok ${product.nama} tidak mencukupi (sisa ${product.stok} cup).`, "error");
        return;
      }
      setCart(
        cart.map((item) =>
          item.product.kode === product.kode
            ? { ...item, quantity: item.quantity + 1 }
            : item
        )
      );
      showAlert(`Jumlah "${product.nama}" ditambah di keranjang! ☕`, "success");
    } else {
      setCart([...cart, { product, quantity: 1 }]);
      showAlert(`"${product.nama}" berhasil dimasukkan ke keranjang! ☕`, "success");
    }
  };

  // Modify cart item quantity
  const updateQuantity = (kode: string, delta: number) => {
    const item = cart.find((i) => i.product.kode === kode);
    if (!item) return;

    const originalProduct = products.find((p) => p.kode === kode);
    if (!originalProduct) return;

    const targetQuantity = item.quantity + delta;

    if (targetQuantity <= 0) {
      setCart(cart.filter((i) => i.product.kode !== kode));
      return;
    }

    if (targetQuantity > originalProduct.stok) {
      showAlert(`Stok hanya tersisa ${originalProduct.stok} cup.`, "error");
      return;
    }

    setCart(
      cart.map((i) => (i.product.kode === kode ? { ...i, quantity: targetQuantity } : i))
    );
  };

  // Quick fill payment cash suggestions
  const cashSuggestions = useMemo(() => {
    const total = cartTotals.totalHarga;
    if (total === 0) return [];
    const options = [total, 10000, 20000, 50000, 100000];
    const suggestions = options.filter(o => o >= total);
    // Add custom rounded up option
    const next10k = Math.ceil(total / 10000) * 10000;
    if (!suggestions.includes(next10k) && next10k > total) {
      suggestions.push(next10k);
    }
    return Array.from(new Set(suggestions)).sort((a, b) => a - b);
  }, [cartTotals.totalHarga]);

  // Actual checkout execution block
  const executeValueCheckout = (total: number, hpp: number) => {
    // Create transactional snaps and record history log
    const orderItemsSnapshots: OrderItemSnapshot[] = cart.map((item) => ({
      kode: item.product.kode,
      nama: item.product.nama,
      hargaJualSnapshot: item.product.hargaJual,
      hppSnapshot: item.product.hpp,
      quantity: item.quantity,
    }));

    const nextTxNum = orders.length + 1;
    const txId = `TX-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}-${String(nextTxNum).padStart(4, "0")}`;

    const newOrder: Order = {
      id: txId,
      tanggal: new Date().toISOString(),
      items: orderItemsSnapshots,
      totalHarga: total,
      totalHpp: hpp,
      totalLaba: total - hpp,
      metodePembayaran: paymentMethod,
      kasirnya: currentCashierName,
      cashReceived: paymentMethod === "Cash" || paymentMethod === "Campuran" ? Number(cashAmount) : undefined,
      cashChange: paymentMethod === "Cash" ? changeDue : undefined,
    };

    // Update product cup stocks! (Decrease by -1 cup per item purchased, reflecting the rule in PRD)
    const updatedProductsList = products.map((prod) => {
      const purchased = cart.find((item) => item.product.kode === prod.kode);
      if (purchased) {
        return {
          ...prod,
          stok: Math.max(0, prod.stok - purchased.quantity),
        };
      }
      return prod;
    });

    const updatedOrdersList = [newOrder, ...orders];

    // Persist to parent states
    onProductsUpdate(updatedProductsList);
    onOrdersUpdate(updatedOrdersList);

    // Save to localStorage of course
    saveStoredProducts(updatedProductsList);
    saveStoredOrders(updatedOrdersList);

    // Prompt receipt popup success
    setCheckoutResult(newOrder);
    setReceiptPrinted(false);

    // Reset current active cart
    setCart([]);
    setCashAmount("");
    showAlert(`Transaksi ${txId} Berhasil! 💸 Struk belanja siap dicetak/download.`, "success");
  };

  // Process transaction and reduce stock (Two-stage aesthetic validation check)
  const handleCheckout = (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;

    const total = cartTotals.totalHarga;
    const hpp = cartTotals.totalHpp;

    // 1. Validation checks
    if (paymentMethod === "Cash") {
      const cash = parseFloat(cashAmount) || 0;
      if (cash < total) {
        setCheckoutModal({
          type: "warning",
          title: "Uang Pembayaran Kurang",
          message: `Nominal uang cash yang diberikan masih kurang. Total tagihan adalah ${formatRupiah(total)}, sedangkan uang yang dimasukkan hanya ${formatRupiah(cash)}. Harap sampaikan kekurangan sebesar ${formatRupiah(total - cash)} ke pelanggan.`
        });
        return;
      }
    } else if (paymentMethod === "Campuran") {
      const cashPaid = parseFloat(cashAmount) || 0;
      if (cashPaid <= 0) {
        setCheckoutModal({
          type: "warning",
          title: "Porsi Cash Kosong",
          message: "Untuk metode pembayaran campuran, Anda harus memasukkan nominal uang cash yang diterima (harus lebih besar dari Rp 0) sebagai uang muka."
        });
        return;
      }
      if (cashPaid >= total) {
        setCheckoutModal({
          type: "warning",
          title: "Kelebihan Uang Cash",
          message: `Porsi cash ${formatRupiah(cashPaid)} tidak boleh melebihi atau menyamai total tagihan ${formatRupiah(total)}. Silakan gunakan mode pembayaran 'Cash' penuh jika ingin melunasi seluruhnya dengan cash.`
        });
        return;
      }
    }

    // Double check stocks
    for (const item of cart) {
      const original = products.find((p) => p.kode === item.product.kode);
      if (!original || original.stok < item.quantity) {
        const stockLeft = original ? original.stok : 0;
        setCheckoutModal({
          type: "warning",
          title: "Stok Cup Tidak Mencukupi",
          message: `Stok menu "${item.product.nama}" saat ini hanya tersisa ${stockLeft} cup. Mohon maaf belum bisa melayani pesanan sebanyak ${item.quantity} cup.`
        });
        return;
      }
    }

    // 2. Build details for Confirmation Dialog
    const confirmDetails = [
      { label: "METODE PENERIMAAN", value: paymentMethod === "Campuran" ? "CAMPURAN (CASH + QRIS)" : paymentMethod.toUpperCase(), isHighlighted: true },
      { label: "TOTAL TAGIHAN BELANJA", value: formatRupiah(total) }
    ];

    if (paymentMethod === "Cash") {
      const cash = parseFloat(cashAmount) || 0;
      confirmDetails.push({ label: "NOMINAL CASH DIBAYAR", value: formatRupiah(cash) });
      confirmDetails.push({ label: "KEMBALIAN KASIR", value: formatRupiah(changeDue) });
    } else if (paymentMethod === "Campuran") {
      const cashPaid = parseFloat(cashAmount) || 0;
      const qrisPaid = total - cashPaid;
      confirmDetails.push({ label: "LUNAS CASH", value: formatRupiah(cashPaid) });
      confirmDetails.push({ label: "SISA QRIS DI-SCAN", value: formatRupiah(qrisPaid) });
    } else {
      confirmDetails.push({ label: "NILAI QRIS", value: formatRupiah(total) });
    }

    setCheckoutModal({
      type: "confirm",
      title: "Konfirmasi Kelayakan & Bayar",
      message: `Pembayaran akan diproses atas nama kasir "${currentCashierName}". Pastikan pesanan dan cara pembayaran sudah divalidasi.`,
      details: confirmDetails,
      onConfirm: () => {
        executeValueCheckout(total, hpp);
        setCheckoutModal(null);
      }
    });
  };

  // Format WhatsApp Link
  const getWhatsappShareUrl = (order: Order | null, phone: string) => {
    if (!order || !phone) return "#";
    // Sanitize phone: remove non-identity digits
    let cleanPhone = phone.replace(/[^0-9]/g, "");
    if (cleanPhone.startsWith("0")) {
      cleanPhone = "62" + cleanPhone.slice(1);
    } else if (cleanPhone.length > 0 && !cleanPhone.startsWith("62")) {
      cleanPhone = "62" + cleanPhone;
    }

    // Compose receipt message
    let itemLines = "";
    order.items.forEach((it) => {
      itemLines += `- ${it.nama.toUpperCase()} x${it.quantity} @ Rp ${it.hargaJualSnapshot.toLocaleString("id-ID")}\n`;
    });

    let paymentDetail = "";
    if (order.metodePembayaran === "Cash") {
      paymentDetail = `Metode: Cash\nBayar: Rp ${order.cashReceived?.toLocaleString("id-ID")}\nKembali: Rp ${order.cashChange?.toLocaleString("id-ID")}`;
    } else if (order.metodePembayaran === "Campuran") {
       const cashPaid = order.cashReceived || 0;
       const qrisPaid = order.totalHarga - cashPaid;
       paymentDetail = `Metode: Campuran\n- Cash: Rp ${cashPaid.toLocaleString("id-ID")}\n- QRIS: Rp ${qrisPaid.toLocaleString("id-ID")}`;
    } else {
      paymentDetail = `Metode: QRIS`;
    }

    const receiptText = `*UNO COFFEE EXPRESS*\n` +
      `Sistem POS \n` +
      `=========================\n` +
      `Tanggal: ${new Date(order.tanggal).toLocaleDateString("id-ID")} ${new Date(order.tanggal).toLocaleTimeString("id-ID")}\n` +
      `ID Transaksi: ${order.id}\n` +
      `Kasir: ${order.kasirnya}\n\n` +
      `*PESANAN:*\n` +
      `${itemLines}\n` +
      `*Total Tagihan: Rp ${order.totalHarga.toLocaleString("id-ID")}*\n` +
      `-------------------------\n` +
      `${paymentDetail}\n` +
      `=========================\n` +
      `Terima kasih telah berbelanja di Uno coffee! ☕`;

    return `https://api.whatsapp.com/send?phone=${cleanPhone}&text=${encodeURIComponent(receiptText)}`;
  };

  // Standalone high-fidelity native print trigger
  const handlePrintReceipt = () => {
    if (!checkoutResult) return;
    setReceiptPrinted(true);
    window.print();
  };

  // Instant High-Fidelity Printable Thermal Receipt File Downloader
  const handleDownloadOfflineReceipt = () => {
    if (!checkoutResult) return;
    setReceiptPrinted(true);

    let itemLines = "";
    checkoutResult.items.forEach((it) => {
      itemLines += `
        <div style="display: flex; justify-content: space-between; font-size: 13px; margin-bottom: 5px;">
          <div style="max-width: 70%; text-align: left;">
            <div style="font-weight: 800; text-transform: uppercase;">${it.nama}</div>
            <div style="font-size: 11px; color: #4b5563;">${it.quantity} x Rp ${it.hargaJualSnapshot.toLocaleString("id-ID")}</div>
          </div>
          <div style="font-weight: 800; text-align: right;">Rp ${(it.hargaJualSnapshot * it.quantity).toLocaleString("id-ID")}</div>
        </div>
      `;
    });

    let paymentDetail = "";
    if (checkoutResult.metodePembayaran === "Cash") {
      paymentDetail = `
        <div style="display: flex; justify-content: space-between; margin-bottom: 3.5px; font-size: 12px;">
          <span>Metode:</span>
          <span style="font-weight: 800;">CASH</span>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 3.5px; font-size: 12px;">
          <span>Cash Diterima:</span>
          <span>Rp ${(checkoutResult.cashReceived || 0).toLocaleString("id-ID")}</span>
        </div>
        <div style="display: flex; justify-content: space-between; font-weight: 900; font-size: 14px; margin-top: 6px; color: #047857; border-top: 1px dashed #000; padding-top: 6px;">
          <span>Kembalian:</span>
          <span>Rp ${(checkoutResult.cashChange || 0).toLocaleString("id-ID")}</span>
        </div>
      `;
    } else if (checkoutResult.metodePembayaran === "Campuran") {
      const cashPaid = checkoutResult.cashReceived || 0;
      const qrisPaid = checkoutResult.totalHarga - cashPaid;
      paymentDetail = `
        <div style="display: flex; justify-content: space-between; margin-bottom: 3.5px; font-size: 12px;">
          <span>Metode:</span>
          <span style="font-weight: 800;">CAMPURAN</span>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 3.5px; font-size: 12px;">
          <span>- Porsi Cash:</span>
          <span>Rp ${cashPaid.toLocaleString("id-ID")}</span>
        </div>
        <div style="display: flex; justify-content: space-between; margin-bottom: 3.5px; font-size: 12px; color: #4f46e5; font-weight: 800;">
          <span>- Porsi QRIS:</span>
          <span>Rp ${qrisPaid.toLocaleString("id-ID")}</span>
        </div>
      `;
    } else {
      paymentDetail = `
        <div style="display: flex; justify-content: space-between; font-size: 12px;">
          <span>Metode:</span>
          <span style="font-weight: 800; color: #4f46e5;">QRIS (100%)</span>
        </div>
      `;
    }

    const htmlContent = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Struk Uno Coffee #${checkoutResult.id}</title>
  <style>
    @media print {
      @page {
        size: 58mm auto;
        margin: 0;
      }
      body {
        background: #fff !important;
        margin: 0 !important;
        padding: 4mm !important;
        width: 50mm !important;
      }
      .no-print {
        display: none !important;
      }
      .receipt-card {
        border: none !important;
        box-shadow: none !important;
        padding: 0 !important;
        width: 100% !important;
      }
    }
    body {
      font-family: 'Courier New', Courier, monospace;
      font-size: 11px;
      color: #000;
      background-color: #f3f4f6;
      margin: 0;
      padding: 20px;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      min-height: 100vh;
    }
    .receipt-card {
      background: #fff;
      border: 2px solid #000;
      padding: 16px;
      width: 58mm;
      box-shadow: 4px 4px 0px 0px rgba(0,0,0,1);
      box-sizing: border-box;
    }
    .text-center { text-align: center; }
    .divider { border-top: 1px dashed #000; margin: 8px 0; }
    .double-divider { border-top: 2px dashed #000; margin: 8px 0; }
    .font-brand { font-size: 15px; font-weight: bold; letter-spacing: 0.5px; }
    .footer-text { font-size: 9px; font-style: italic; margin-top: 15px; text-align: center; line-height: 1.30; }
    .no-print {
      margin-top: 16px;
      width: 58mm;
    }
    .btn {
      width: 100%;
      background: #4f46e5;
      color: white;
      border: 2px solid #000;
      padding: 10px;
      font-weight: 800;
      cursor: pointer;
      text-align: center;
      text-transform: uppercase;
      box-shadow: 2px 2px 0px rgba(0,0,0,1);
      font-family: sans-serif;
      font-size: 11px;
    }
    .btn:hover {
      background: #3730a3;
    }
  </style>
</head>
<body onload="setTimeout(function(){ window.print(); }, 500);">
  <div class="receipt-card">
    <div class="text-center">
      <div class="font-brand">UNO COFFEE EXPRESS</div>
      <div style="font-size: 9px; margin-top: 2.5px; font-weight: bold;">SISTEM POS</div>
      <div style="font-size: 9px; color: #374151; margin-top: 2px;">${new Date(checkoutResult.tanggal).toLocaleDateString("id-ID")} ${new Date(checkoutResult.tanggal).toLocaleTimeString("id-ID")}</div>
    </div>

    <div class="divider"></div>

    <div style="display: flex; justify-content: space-between; font-size: 10px;">
      <span>ID STRUK:</span>
      <span style="font-weight: bold;">${checkoutResult.id}</span>
    </div>
    <div style="display: flex; justify-content: space-between; font-size: 10px; margin-top: 1.5px;">
      <span>KASIR:</span>
      <span style="font-weight: bold; text-transform: uppercase;">${checkoutResult.kasirnya}</span>
    </div>

    <div class="divider"></div>

    <div style="font-weight: bold; margin-bottom: 6px; font-size: 10px; text-decoration: underline; text-align: left;">ITEM MINUMAN</div>
    ${itemLines}

    <div class="divider"></div>

    <div style="display: flex; justify-content: space-between; font-size: 11px; margin-bottom: 2.5px;">
      <span>Subtotal:</span>
      <span>Rp ${checkoutResult.totalHarga.toLocaleString("id-ID")}</span>
    </div>
    <div style="display: flex; justify-content: space-between; font-size: 12px; font-weight: bold; margin-bottom: 5px;">
      <span>TOTAL TAGIHAN:</span>
      <span>Rp ${checkoutResult.totalHarga.toLocaleString("id-ID")}</span>
    </div>

    <div class="double-divider"></div>

    <div>
      ${paymentDetail}
    </div>

    <div class="divider"></div>

    <div class="footer-text">
      Terima kasih & Selamat menikmati Coffee Anda! ☕
    </div>
  </div>
  
  <div class="no-print">
    <button class="btn" onclick="window.print();">🖨️ CETAK SEKARANG / SIMPAN PDF</button>
  </div>
</body>
</html>`;

    const blob = new Blob([htmlContent], { type: "text/html;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `struk_unocoffee_${checkoutResult.id}.html`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      {/* Header bar */}
      <header className="bg-slate-900 text-white px-6 py-4 border-b-4 border-slate-900 flex items-center justify-between shadow-[0_4px_0_0_rgba(15,23,42,0.15)]">
        <div className="flex items-center gap-3">
          <div className="bg-indigo-600 p-2.5 rounded-xl text-white border-2 border-slate-900 shadow-[2px_2px_0px_0px_white]">
            <ShoppingCart className="w-6 h-6 stroke-[2.5]" />
          </div>
          <div>
            <h1 className="text-xl font-display font-black leading-none uppercase tracking-tight">Uno coffee Express</h1>
            <p className="text-xs text-indigo-200 mt-1 font-mono font-bold uppercase tracking-wider">STAFF MODE • {currentCashierName}</p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <span className="hidden sm:inline-block px-3 py-1 bg-emerald-400 text-slate-950 rounded-md text-xs font-black border-2 border-slate-900 shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] uppercase tracking-wider font-mono">
            🟢 KASIR AKTIF
          </span>
          <button
            onClick={onLogout}
            className="flex items-center gap-2 bg-rose-500 hover:bg-rose-600 text-white border-2 border-slate-900 px-3.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]"
          >
            <LogOut className="w-4 h-4 text-white" />
            <span className="hidden sm:inline">Keluar</span>
          </button>
        </div>
      </header>

      {/* Mobile-only View Toggle Bar (Responsive UX Fix) */}
      <div className="lg:hidden px-4 pt-4 pb-0 flex gap-3">
        <button
          type="button"
          onClick={() => setActiveMobileTab("menu")}
          className={`flex-1 py-3 px-4 rounded-xl border-2 border-slate-900 text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 cursor-pointer ${
            activeMobileTab === "menu"
              ? "bg-slate-900 text-white shadow-[3px_3px_0px_0px_rgba(99,102,241,1)]"
              : "bg-white text-slate-900 hover:bg-slate-50"
          }`}
        >
          <span>🍱 Daftar Menu ({activeProducts.length})</span>
        </button>
        <button
          type="button"
          onClick={() => setActiveMobileTab("cart")}
          className={`flex-1 py-3 px-4 rounded-xl border-2 border-slate-900 text-xs font-black uppercase tracking-wider transition-all flex items-center justify-center gap-2 relative cursor-pointer ${
            activeMobileTab === "cart"
              ? "bg-slate-900 text-white shadow-[3px_3px_0px_0px_rgba(99,102,241,1)]"
              : "bg-white text-slate-900 hover:bg-slate-50"
          }`}
        >
          <span>🛒 Keranjang</span>
          {cart.length > 0 ? (
            <span className="px-2.5 py-0.5 text-[9px] font-mono font-black bg-rose-500 text-white rounded-full border border-slate-900 animate-bounce">
              {cart.reduce((sum, item) => sum + item.quantity, 0)}
            </span>
          ) : (
            <span className="text-[10px] font-mono text-slate-400">0</span>
          )}
        </button>
      </div>

      {/* Primary POS split screen */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Products Grid Pane - Left (7 cols) */}
        <div className={`${activeMobileTab === "menu" ? "flex" : "hidden lg:flex"} lg:col-span-7 xl:col-span-8 flex-col gap-4 w-full`}>
          {/* Action Row */}
          <div className="bg-white rounded-xl p-4 md:p-5 border-2 border-slate-900 flex flex-col sm:flex-row gap-3 items-center justify-between shadow-[4px_4px_0px_0px_rgba(15,23,42,1)]">
            <h2 className="text-lg font-display font-black text-slate-900 self-start sm:self-center flex items-center gap-2 uppercase tracking-wide">
              🍱 Menu Coffee
              <span className="text-xs font-mono font-black px-2.5 py-1 bg-indigo-50 border-2 border-slate-900 rounded text-indigo-600 uppercase">
                {activeProducts.length} Varian
              </span>
            </h2>

            {/* Input pencarian */}
            <div className="relative w-full sm:w-72">
              <span className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-500">
                <Search className="w-4 h-4 text-slate-950 stroke-[2.5]" />
              </span>
              <input
                id="search-input"
                type="text"
                placeholder="Cari kode atau nama menu..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-slate-50 pl-9 pr-3 py-2.5 border-2 border-slate-900 rounded-lg text-sm font-bold text-slate-950 focus:outline-none focus:ring-4 focus:ring-indigo-100 placeholder:text-slate-400 font-mono"
              />
            </div>
          </div>

          {/* Products Catalog Cards */}
          <div id="products-catalog-grid" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {filteredProducts.map((p) => {
              const isLowStock = p.stok < 10 && p.stok > 0;
              const isOutOfStock = p.stok === 0;

              return (
                <div
                  key={p.kode}
                  onClick={() => !isOutOfStock && addToCart(p)}
                  className={`bg-white rounded-xl border-2 border-slate-900 overflow-hidden p-5 flex flex-col justify-between transition-all cursor-pointer relative select-none ${
                    isOutOfStock 
                      ? "opacity-50 border-rose-300 bg-slate-100 pointer-events-none" 
                      : "shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] hover:translate-x-[2px] hover:translate-y-[2px] hover:shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]"
                  }`}
                >
                  {/* Category Cup Pill */}
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <span className="text-xs font-mono font-black bg-slate-900 text-white px-2.5 py-1 rounded border border-slate-950">
                      {p.kode}
                    </span>

                    {/* Stock Alert Warning Pill */}
                    {isLowStock && (
                      <span className="text-[10px] font-mono font-black bg-amber-300 text-slate-950 border-2 border-slate-900 px-2 py-0.5 rounded-full flex items-center gap-1 animate-pulse">
                        <AlertTriangle className="w-3.5 h-3.5" />
                        SISA {p.stok} CUP
                      </span>
                    )}

                    {isOutOfStock && (
                      <span className="text-[10px] font-mono font-black bg-rose-500 text-white border-2 border-slate-900 px-2 py-0.5 rounded-full flex items-center gap-1 uppercase">
                        STOK HABIS
                      </span>
                    )}

                    {!isLowStock && !isOutOfStock && (
                      <span className="text-[10px] font-mono font-black bg-white border-2 border-slate-900 text-slate-700 px-2.5 py-0.5 rounded-full">
                        STOK: {p.stok}
                      </span>
                    )}
                  </div>

                  <div className="mb-4">
                    <h3 className="font-display font-black text-lg text-slate-900 tracking-tight line-clamp-1 uppercase">
                      {p.nama}
                    </h3>
                    <p className="text-base font-mono font-black text-indigo-600 mt-1">
                      {formatRupiah(p.hargaJual)}
                    </p>
                  </div>

                  {/* Operational Interactive Button */}
                  <div className="mt-auto pt-3 border-t-2 border-slate-100">
                    {isOutOfStock ? (
                      <button
                        disabled
                        className="w-full bg-slate-200 text-slate-400 border border-slate-300 text-xs font-black py-2 rounded-lg flex items-center justify-center gap-1 uppercase tracking-wider"
                      >
                        KOSONG
                      </button>
                    ) : (
                      <button
                        type="button"
                        className="w-full bg-slate-50 hover:bg-indigo-600 hover:text-white text-slate-900 border-2 border-slate-900 text-xs font-black py-2 rounded-lg transition-all flex items-center justify-center gap-1.5 font-display uppercase tracking-wider"
                      >
                        <span>Pilih Menu</span>
                        <ChevronRight className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}

            {filteredProducts.length === 0 && (
              <div className="col-span-full py-16 text-center bg-white rounded-xl border-2 border-slate-900 p-6 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)]">
                <AlertTriangle className="w-12 h-12 text-rose-500 mx-auto mb-2" />
                <h4 className="font-black font-display text-slate-900 text-lg uppercase">Menu Tidak Ditemukan</h4>
                <p className="text-xs text-slate-500 mt-1.5 max-w-sm mx-auto font-medium">
                  Kata pencarian "{searchQuery}" tidak cocok dengan kode atau nama menu yang aktif di lapangan.
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Live Cart Pane - Right (5 cols / 4 cols) */}
        <div className={`${activeMobileTab === "cart" ? "block" : "hidden lg:block"} lg:col-span-5 xl:col-span-4 sticky top-6 w-full`}>
          <div className="bg-white rounded-xl border-2 border-slate-900 shadow-[6px_6px_0px_0px_rgba(15,23,42,1)] flex flex-col">
            <div className="p-4 bg-slate-50 border-b-2 border-slate-900 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ShoppingCart className="w-5 h-5 text-slate-950 stroke-[2.5]" />
                <h2 className="font-display font-black text-base text-slate-900 uppercase">Keranjang Aktif</h2>
              </div>
              {cart.length > 0 && (
                <button
                  onClick={() => {
                    setCart([]);
                    showAlert("Keranjang belanja berhasil dikosongkan.", "info");
                  }}
                  className="text-xs font-black text-rose-500 hover:text-rose-700 flex items-center gap-1 bg-rose-50 px-2.5 py-1 rounded border border-rose-200 uppercase cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  Reset
                </button>
              )}
            </div>

            {/* Cart Items List */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 min-h-[160px] max-h-[380px] lg:max-h-[440px]">
              <AnimatePresence initial={false}>
                {cart.map((item) => (
                  <motion.div
                    key={item.product.kode}
                    layout
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: -20 }}
                    className="p-3 bg-white border-2 border-slate-900 rounded-lg flex items-center justify-between gap-3 shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]"
                  >
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-1.5">
                        <span className="text-[10px] font-mono font-black bg-slate-900 text-white px-2 py-0.5 rounded">
                          {item.product.kode}
                        </span>
                        <h4 className="text-xs font-black text-slate-900 truncate uppercase font-display">{item.product.nama}</h4>
                      </div>
                      <p className="text-[10px] text-slate-500 mt-0.5 font-mono font-bold">
                        {formatRupiah(item.product.hargaJual)} x {item.quantity}
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <div className="flex items-center border-2 border-slate-900 bg-white rounded overflow-hidden">
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.product.kode, -1)}
                          className="px-2.5 py-1 text-xs font-black text-slate-900 hover:bg-slate-100 transition"
                        >
                          -
                        </button>
                        <span className="px-2 text-xs font-mono font-black text-slate-900 bg-slate-50 border-x-2 border-slate-900 min-w-[20px] text-center block">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          onClick={() => updateQuantity(item.product.kode, 1)}
                          className="px-2.5 py-1 text-xs font-black text-slate-900 hover:bg-slate-100 transition"
                        >
                          +
                        </button>
                      </div>

                      <button
                        onClick={() => {
                          setCart(cart.filter((i) => i.product.kode !== item.product.kode));
                          showAlert(`"${item.product.nama}" dikeluarkan dari keranjang.`, "info");
                        }}
                        className="p-1.5 bg-rose-50 hover:bg-rose-100 text-rose-500 rounded border border-rose-200 transition cursor-pointer"
                        title="Hapus"
                      >
                        <Trash2 className="w-3.5 h-3.5 stroke-[2.5]" />
                      </button>
                    </div>
                  </motion.div>
                ))}
              </AnimatePresence>

              {cart.length === 0 && (
                <div className="py-12 text-center text-slate-400">
                  <ShoppingCart className="w-10 h-10 mx-auto mb-2 opacity-20 text-slate-950" />
                  <p className="text-xs font-bold uppercase tracking-wider text-slate-700">KERANJANG KOSONG</p>
                  <p className="text-[10px] text-slate-500 mt-1 max-w-[200px] mx-auto font-medium">Klik menu minuman di sebelah kiri untuk menambah ke transaksi.</p>
                </div>
              )}
            </div>

            {/* Calculations and Form Processing */}
            <div className="p-4 bg-slate-50 border-t-2 border-slate-900 space-y-4">
              <div className="space-y-1.5 font-mono">
                <div className="flex justify-between text-xs text-slate-600 font-bold">
                  <span>Subtotal</span>
                  <span>{formatRupiah(cartTotals.totalHarga || 0)}</span>
                </div>
                <div className="flex justify-between text-base font-black text-slate-950 pt-1 border-t-2 border-dashed border-slate-300">
                  <span>Total Tagihan:</span>
                  <span className="text-lg text-indigo-600 font-bold">{formatRupiah(cartTotals.totalHarga || 0)}</span>
                </div>
              </div>

              {cart.length > 0 && (
                <form onSubmit={handleCheckout} className="space-y-4 pt-4 border-t-2 border-slate-900">
                  {/* Payment Method Picker */}
                  <div>
                    <label className="block text-[10px] font-black text-slate-900 uppercase tracking-widest mb-2 font-display">
                      PILIH METODE BAYAR
                    </label>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { key: "Cash", label: "Cash", icon: Wallet },
                        { key: "QRIS", label: "QRIS", icon: CreditCard },
                        { key: "Campuran", label: "Campuran", icon: CreditCard },
                      ].map((pay) => {
                        const IconComponent = pay.icon;
                        const isSelected = paymentMethod === pay.key;
                        return (
                          <button
                            key={pay.key}
                            type="button"
                            onClick={() => {
                              setPaymentMethod(pay.key as any);
                              if (pay.key !== "Cash" && pay.key !== "Campuran") setCashAmount("");
                            }}
                            className={`flex flex-col items-center justify-center p-2.5 rounded-lg border-2 text-center transition-all cursor-pointer ${
                              isSelected
                                ? "bg-indigo-600 text-white border-slate-900 shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] font-black"
                                : "bg-white border-slate-900 text-slate-900 hover:bg-slate-50"
                            }`}
                          >
                            <IconComponent className={`w-4 h-4 mb-1 stroke-[2] ${isSelected ? 'text-white' : 'text-slate-950'}`} />
                            <span className="text-[10px] uppercase font-black tracking-wider leading-none">{pay.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Cash received details (If Cash or Campuran method elected) */}
                  {(paymentMethod === "Cash" || paymentMethod === "Campuran") && (
                    <motion.div
                      initial={{ opacity: 0, height: 0 }}
                      animate={{ opacity: 1, height: "auto" }}
                      className="space-y-2.5 overflow-hidden"
                    >
                      <div>
                        <label className="block text-[10px] font-black text-slate-900 uppercase tracking-wider mb-1.5 font-display">
                          {paymentMethod === "Campuran" ? "NOMINAL CASH DITERIMA (RUPIAH)" : "UANG DITERIMA (RUPIAH)"}
                        </label>
                        <input
                          id="cash-amount-input"
                          type="number"
                          required
                          placeholder={paymentMethod === "Campuran" ? "Misal: 10000" : "Contoh: 50000"}
                          value={cashAmount}
                          onChange={(e) => setCashAmount(e.target.value)}
                          className="w-full bg-white px-3 py-2.5 border-2 border-slate-900 rounded-lg text-sm focus:outline-none focus:ring-4 focus:ring-indigo-100 text-right font-mono font-black text-slate-900"
                          min={paymentMethod === "Cash" ? cartTotals.totalHarga : 1}
                        />
                      </div>
 
                      {/* Cash suggestions pills */}
                      {paymentMethod === "Cash" && (
                        <div className="flex flex-wrap gap-1.5">
                          {cashSuggestions.map((sug) => (
                            <button
                              key={sug}
                              type="button"
                              onClick={() => setCashAmount(String(sug))}
                              className="bg-white hover:bg-slate-100 border-2 border-slate-900 rounded-lg px-2.5 py-1 text-xs text-slate-900 font-mono font-black shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]"
                            >
                              {formatRupiah(sug)}
                            </button>
                          ))}
                        </div>
                      )}

                      {/* Change Due Indicator / QRIS Split Indicator */}
                      {paymentMethod === "Cash" && parseFloat(cashAmount) >= cartTotals.totalHarga && (
                        <div className="p-3 bg-emerald-100 border-2 border-slate-900 rounded-lg flex justify-between items-center text-xs font-mono font-bold text-slate-900">
                          <span className="font-extrabold uppercase text-slate-700">Kembalian:</span>
                          <span className="font-black text-emerald-700 font-mono text-sm">{formatRupiah(changeDue)}</span>
                        </div>
                      )}

                      {paymentMethod === "Campuran" && parseFloat(cashAmount) > 0 && (
                        <div className="p-3 bg-indigo-50 border-2 border-slate-900 rounded-lg space-y-1.5 text-xs font-mono font-bold text-slate-900">
                          <div className="flex justify-between items-center">
                            <span className="font-extrabold uppercase text-slate-600 font-sans text-[10px]">Porsi Cash:</span>
                            <span className="font-black text-slate-900 font-mono">{formatRupiah(parseFloat(cashAmount) || 0)}</span>
                          </div>
                          <div className="flex justify-between items-center pt-1.5 border-t border-dashed border-slate-300">
                            <span className="font-extrabold uppercase text-indigo-700 font-sans text-[10px]">Sisa via QRIS:</span>
                            <span className="font-black text-indigo-700 font-mono text-sm">
                              {cartTotals.totalHarga - (parseFloat(cashAmount) || 0) > 0
                                ? formatRupiah(cartTotals.totalHarga - (parseFloat(cashAmount) || 0))
                                : "Rp 0 (Gunakan Cash Penuh)"}
                            </span>
                          </div>
                        </div>
                      )}
                    </motion.div>
                  )}

                  {/* Submit checkout buttons */}
                  <button
                    id="checkout-confirm-btn"
                    type="submit"
                    className="w-full bg-indigo-600 hover:bg-slate-900 text-white font-black py-4 px-4 rounded-lg border-2 border-slate-900 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] hover:shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] hover:translate-x-[2px] hover:translate-y-[2px] transition-all flex items-center justify-center gap-2 cursor-pointer font-display uppercase tracking-widest text-sm"
                  >
                    <span>Bayar & Cetak Struk</span>
                    <ArrowRight className="w-5 h-5" />
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </main>

      {/* FOOTER BAR FOR DESIGN AND INTENTIONALITY */}
      <footer className="mt-auto py-6 bg-white border-t-2 border-slate-900 text-center text-xs text-slate-500 font-bold">
        <div className="max-w-7xl mx-auto px-4 flex flex-col sm:flex-row justify-between items-center gap-2">
          <p>© 2026 UNO COFFEE EXPRESS POS v3.0.</p>
        </div>
      </footer>

      {/* Transaction Success Pop-Up Invoice / Receipt Modal */}
      <AnimatePresence>
        {checkoutResult && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              id="thermal-print-area-wrapper"
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white max-w-sm w-full rounded-xl shadow-[8px_8px_0px_0px_rgba(15,23,42,1)] p-6 border-4 border-slate-900 relative text-slate-900 divide-y-2 divide-dashed divide-slate-400 font-mono"
            >
              {/* Receipt Header */}
              <div className="text-center pb-4 space-y-1">
                <div className="mx-auto w-10 h-10 bg-emerald-400 text-slate-950 rounded-lg flex items-center justify-center mb-1.5 border-2 border-slate-950 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)]">
                  <Check className="w-5 h-5 stroke-[3px]" />
                </div>
                <h3 className="font-display font-black text-lg tracking-wide uppercase">Unocoffee Express</h3>
                <p className="text-[10px] text-slate-500 uppercase tracking-widest font-black">Sistem POS</p>
                <p className="text-[10px] text-slate-400 font-bold">{new Date(checkoutResult.tanggal).toLocaleString("id-ID")}</p>
              </div>

              {/* Receipt Body Item Lines */}
              <div className="py-4 space-y-2">
                <div className="flex justify-between text-[11px] font-black text-slate-700 font-mono">
                  <span>ID TRANS</span>
                  <span>{checkoutResult.id}</span>
                </div>
                
                <div className="space-y-1.5 pt-2">
                  {checkoutResult.items.map((it) => (
                    <div key={it.kode} className="flex justify-between items-start text-xs font-mono font-bold">
                      <div className="max-w-[70%]">
                        <div className="uppercase font-extrabold">{it.nama}</div>
                        <div className="text-[10px] text-slate-500">
                          {it.quantity} x {formatRupiah(it.hargaJualSnapshot)}
                        </div>
                      </div>
                      <span className="font-black text-slate-900">{formatRupiah(it.hargaJualSnapshot * it.quantity)}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Receipt Pricing Summaries */}
              <div className="py-4 space-y-1.5 font-mono text-xs font-bold">
                <div className="flex justify-between">
                  <span>Subtotal:</span>
                  <span>{formatRupiah(checkoutResult.totalHarga)}</span>
                </div>
                <div className="flex justify-between text-sm font-black text-slate-950 border-t border-dashed border-slate-300 pt-1.5">
                  <span>TOTAL AKHIR:</span>
                  <span>{formatRupiah(checkoutResult.totalHarga)}</span>
                </div>
                <div className="flex justify-between text-[11px] text-slate-500">
                  <span>Metode:</span>
                  <span className="uppercase font-black">{checkoutResult.metodePembayaran}</span>
                </div>

                {checkoutResult.metodePembayaran === "Cash" && (
                  <>
                    <div className="flex justify-between text-[11px]">
                      <span>Dibayar:</span>
                      <span>{formatRupiah(checkoutResult.cashReceived || 0)}</span>
                    </div>
                    <div className="flex justify-between text-emerald-800 font-black text-sm">
                      <span>Kembalian:</span>
                      <span>{formatRupiah(checkoutResult.cashChange || 0)}</span>
                    </div>
                  </>
                )}

                {checkoutResult.metodePembayaran === "Campuran" && (
                  <>
                    <div className="flex justify-between text-[11px] text-slate-800 pt-1">
                      <span>Porsi Cash:</span>
                      <span>{formatRupiah(checkoutResult.cashReceived || 0)}</span>
                    </div>
                    <div className="flex justify-between text-[11px] text-indigo-800 font-extrabold pb-1">
                      <span>Porsi QRIS:</span>
                      <span>{formatRupiah(checkoutResult.totalHarga - (checkoutResult.cashReceived || 0))}</span>
                    </div>
                  </>
                )}
              </div>

              {/* Optional WhatsApp share input & button */}
              <div className="py-4 space-y-2 border-t-2 border-dashed border-slate-300">
                <label className="block text-[10px] font-black text-indigo-600 uppercase tracking-wider font-sans">
                  📲 KIRIM STRUK WHATSAPP (OPSIONAL)
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder="Contoh: 0812345678"
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    className="flex-grow bg-slate-50 px-3 py-2 border-2 border-slate-950 rounded-lg text-xs font-mono font-bold text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-300"
                  />
                  {whatsappNumber ? (
                    <a
                      href={getWhatsappShareUrl(checkoutResult, whatsappNumber)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="bg-emerald-500 hover:bg-emerald-600 text-slate-950 px-3 py-2 rounded-lg border-2 border-slate-950 text-xs font-black shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] uppercase tracking-wider transition-all flex items-center justify-center text-center"
                    >
                      Kirim
                    </a>
                  ) : (
                    <button
                      disabled
                      type="button"
                      className="bg-slate-200 text-slate-400 px-3 py-2 rounded-lg border-2 border-slate-300 text-xs font-black uppercase tracking-wider cursor-not-allowed"
                    >
                      Kirim
                    </button>
                  )}
                </div>
              </div>

              {/* Receipt Footer Controls */}
              <div className="pt-4 text-center space-y-3">
                <p className="text-[10px] text-slate-500 italic font-medium">
                        Terima kasih & Selamat menikmati Coffee Anda! ☕
                </p>
                <div className="no-print flex flex-col gap-2">
                  <button
                    onClick={handleDownloadOfflineReceipt}
                    className="w-full bg-emerald-500 hover:bg-emerald-600 text-slate-950 font-black py-3 px-4 rounded-lg text-xs tracking-wider transition uppercase font-display cursor-pointer border-2 border-slate-950 shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] hover:translate-x-[1px] hover:translate-y-[1px]"
                  >
                    💾 Cetak dan Simpan File Struk 
                  </button>

                  <button
                    id="close-receipt-btn"
                    onClick={() => {
                      if (!receiptPrinted) {
                        setCheckoutModal({
                          type: "confirm",
                          title: "Struk Belum Dicetak",
                          message: "Struk untuk transaksi ini belum dicetak atau disimpan. Apakah Anda yakin ingin memulai transaksi baru tanpa mencetak struk terlebih dahulu?",
                          confirmText: "Ya, Transaksi Baru",
                          cancelText: "Cetak Terlebih Dahulu",
                          onConfirm: () => {
                            setCheckoutResult(null);
                            setWhatsappNumber("");
                            setCheckoutModal(null);
                          }
                        });
                      } else {
                        setCheckoutResult(null);
                        setWhatsappNumber("");
                      }
                    }}
                    className="w-full bg-slate-900 hover:bg-slate-800 text-white font-black py-3 px-4 rounded-lg text-xs tracking-wider transition uppercase font-display cursor-pointer border-2 border-slate-950 shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]"
                  >
                    Transaksi Baru
                  </button>
                </div>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Aesthetic Custom Toast Alert Notification */}
      <AnimatePresence>
        {alertInfo && (
          <motion.div
            initial={{ opacity: 0, y: -50, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            transition={{ type: "spring", stiffness: 300, damping: 25 }}
            className="fixed top-5 left-1/2 -translate-x-1/2 z-[100] w-[90%] max-w-md pointer-events-auto"
          >
            <div className={`rounded-xl border-4 border-slate-900 p-4 shadow-[5px_5px_0px_0px_rgba(15,23,42,1)] flex items-start gap-4 ${
              alertInfo.type === "error" 
                ? "bg-rose-100 text-rose-950" 
                : alertInfo.type === "success"
                ? "bg-emerald-100 text-emerald-950"
                : "bg-amber-100 text-amber-950"
            }`}>
              <div className="text-xl shrink-0">
                {alertInfo.type === "error" ? "🛑" : alertInfo.type === "success" ? "✅" : "⚠️"}
              </div>
              <div className="flex-1">
                <p className="font-display font-black uppercase text-xs tracking-wider mb-0.5 select-none">
                  {alertInfo.type === "error" ? "Peringatan Kasir" : alertInfo.type === "success" ? "Transaksi Berhasil" : "Notifikasi"}
                </p>
                <p className="font-sans font-bold text-xs leading-normal">
                  {alertInfo.message}
                </p>
              </div>
              <button 
                onClick={() => setAlertInfo(null)}
                className="text-slate-500 hover:text-slate-950 font-black text-xs px-2 py-1 bg-white border-2 border-slate-950 rounded transition cursor-pointer shadow-[1px_1px_0px_0px_rgba(15,23,42,1)] hover:translate-x-[0.5px] hover:translate-y-[0.5px]"
              >
                ✕
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Aesthetic Custom Validation & Confirmation Pop-Up Modal */}
      <AnimatePresence>
        {checkoutModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[90] flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white border-4 border-slate-950 rounded-xl max-w-md w-full p-6 shadow-[8px_8px_0px_0px_rgba(15,23,42,1)]"
            >
              <div className="flex items-start gap-3.5 mb-4">
                <div className={`p-2.5 rounded-lg border-2 border-slate-950 shadow-[2px_2px_0px_0px_rgba(0,0,0,1)] shrink-0 ${
                  checkoutModal.type === "warning" ? "bg-rose-100 text-rose-600" : "bg-emerald-100 text-emerald-600"
                }`}>
                  {checkoutModal.type === "warning" ? (
                    <AlertTriangle className="w-6 h-6 stroke-[2.5]" />
                  ) : (
                    <CheckCircle className="w-6 h-6 stroke-[2.5]" />
                  )}
                </div>
                <div>
                  <h3 className="text-sm font-display font-black uppercase text-slate-950 tracking-wide select-none">
                    {checkoutModal.title}
                  </h3>
                  <p className="text-[10px] text-slate-400 font-mono font-bold uppercase tracking-wider mt-0.5">
                    {checkoutModal.type === "warning" ? "Validasi POS Gagal" : "Konfirmasi Pembayaran"}
                  </p>
                </div>
              </div>

              <p className="text-xs font-bold text-slate-600 font-sans leading-relaxed">
                {checkoutModal.message}
              </p>

              {/* Dynamic Transaction Detail Grid */}
              {checkoutModal.type === "confirm" && checkoutModal.details && (
                <div className="bg-slate-50 border-2 border-slate-950 rounded-lg p-3 my-4 space-y-2 font-mono text-xs shadow-[3px_3px_0px_0px_rgba(15,23,42,1)]">
                  {checkoutModal.details.map((det, index) => (
                    <div 
                      key={index} 
                      className={`flex justify-between items-center ${
                        det.isHighlighted 
                          ? "font-black text-slate-950 border-b border-dashed border-slate-300 pb-1.5" 
                          : "text-slate-600"
                      }`}
                    >
                      <span className="text-[10px] uppercase font-bold text-slate-500 font-sans">{det.label}:</span>
                      <span className={det.isHighlighted ? "text-indigo-600 font-extrabold text-sm font-mono" : "font-extrabold text-slate-950 font-mono"}>
                        {det.value}
                      </span>
                    </div>
                  ))}
                </div>
              )}

              {/* Action Buttons */}
              <div className="flex justify-end gap-3 mt-6 font-display">
                {checkoutModal.type === "confirm" ? (
                  <>
                    <button
                      onClick={() => setCheckoutModal(null)}
                      className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border-2 border-slate-950 rounded-lg text-xs font-black uppercase tracking-wider shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] hover:translate-x-[0.5px] hover:translate-y-[0.5px] cursor-pointer"
                    >
                      {checkoutModal.cancelText || "Batal"}
                    </button>
                    <button
                      onClick={checkoutModal.onConfirm}
                      className="px-4 py-2.5 bg-emerald-500 hover:bg-emerald-600 text-slate-950 border-2 border-slate-950 rounded-lg text-xs font-black uppercase tracking-wider shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] hover:translate-x-[0.5px] hover:translate-y-[0.5px] cursor-pointer flex items-center gap-1"
                    >
                      <span>{checkoutModal.confirmText || "Proses Transaksi ☕"}</span>
                    </button>
                  </>
                ) : (
                  <button
                    onClick={() => setCheckoutModal(null)}
                    className="w-full py-2.5 bg-slate-950 hover:bg-slate-900 text-white border-2 border-slate-950 rounded-lg text-xs font-black uppercase tracking-wider shadow-[3px_3px_0px_0px_rgba(0,0,0,0.15)] cursor-pointer"
                  >
                    Oke, Saya Mengerti
                  </button>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
