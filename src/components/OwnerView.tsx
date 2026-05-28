/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo } from "react";
import { Product, Order, CashierUser, OwnerUser } from "../types";
import { formatRupiah, saveStoredProducts, saveStoredOrders } from "../data";
import { 
  Coffee, Edit3, Plus, Trash, History, TrendingUp, RefreshCcw, 
  AlertTriangle, DollarSign, Package, Check, ClipboardList, Info, LogOut,
  Download, FileText, User, KeyRound
} from "lucide-react";
import { motion, AnimatePresence } from "motion/react";

interface OwnerViewProps {
  products: Product[];
  orders: Order[];
  cashiers: CashierUser[];
  owners: OwnerUser[];
  onProductsUpdate: (updatedProducts: Product[]) => void;
  onOrdersUpdate: (updatedOrders: Order[]) => void;
  onCashiersUpdate: (updatedCashiers: CashierUser[]) => void;
  onOwnersUpdate: (updatedOwners: OwnerUser[]) => void;
  onLogout: () => void;
}

export default function OwnerView({
  products,
  orders,
  cashiers = [],
  owners = [],
  onProductsUpdate,
  onOrdersUpdate,
  onCashiersUpdate,
  onOwnersUpdate,
  onLogout,
}: OwnerViewProps) {
  // Tab control
  const [activeTab, setActiveTab ] = useState<"dashboard" | "manajemen" | "laporan" | "pengaturan_login">("dashboard");

  // State filtering selection of cashiers (Kasir 1 / Kasir 2 / Semua)
  const [selectedCashier, setSelectedCashier] = useState<string>("Semua");

  // Live isolated compared performance stats per cashier (dynamically populated)
  const cashierStats = useMemo(() => {
    const stats: Record<string, { totalOmzet: number; totalLaba: number; totalOrders: number; totalCups: number }> = {};

    cashiers.forEach((c) => {
      stats[c.username] = { totalOmzet: 0, totalLaba: 0, totalOrders: 0, totalCups: 0 };
    });

    if (!stats["Kasir 1"]) stats["Kasir 1"] = { totalOmzet: 0, totalLaba: 0, totalOrders: 0, totalCups: 0 };
    if (!stats["Kasir 2"]) stats["Kasir 2"] = { totalOmzet: 0, totalLaba: 0, totalOrders: 0, totalCups: 0 };

    orders.forEach((ord) => {
      let kasir = ord.kasirnya || "Kasir 1";
      if (kasir === "Kasir" || kasir === "kasir") {
        kasir = "Kasir 1";
      }
      if (!stats[kasir]) {
        stats[kasir] = { totalOmzet: 0, totalLaba: 0, totalOrders: 0, totalCups: 0 };
      }
      stats[kasir].totalOrders += 1;
      stats[kasir].totalOmzet += ord.totalHarga;
      stats[kasir].totalLaba += ord.totalLaba;
      stats[kasir].totalCups += ord.items.reduce((sum, it) => sum + it.quantity, 0);
    });

    return stats;
  }, [orders, cashiers]);

  // Dynamic filtered orders list for checkout log matching
  const filteredOrders = useMemo(() => {
    if (selectedCashier === "Semua") return orders;
    return orders.filter((o) => {
      let kasir = o.kasirnya || "Kasir 1";
      if (kasir === "Kasir" || kasir === "kasir") {
        kasir = "Kasir 1";
      }
      return kasir === selectedCashier;
    });
  }, [orders, selectedCashier]);

  // Form states for Create/Edit Menu Modal
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState<Product | null>(null);
  const [showRestockModal, setShowRestockModal] = useState<Product | null>(null);
  
  // Create / Edit fields
  const [kode, setKode] = useState("");
  const [nama, setNama] = useState("");
  const [hargaJual, setHargaJual] = useState("");
  const [hpp, setHpp] = useState("");
  const [stokAwal, setStokAwal] = useState("");
  const [formError, setFormError] = useState("");

  // Form states for Cashier Management Modal
  const [showAddCashierModal, setShowAddCashierModal] = useState(false);
  const [showEditCashierModal, setShowEditCashierModal] = useState<CashierUser | null>(null);
  const [cashierId, setCashierId] = useState("");
  const [cashierName, setCashierName] = useState("");
  const [cashierPassword, setCashierPassword] = useState("");
  const [cashierError, setCashierError] = useState("");

  // Form states for Owner Management Modal
  const [showAddOwnerModal, setShowAddOwnerModal] = useState(false);
  const [showEditOwnerModal, setShowEditOwnerModal] = useState<OwnerUser | null>(null);
  const [ownerId, setOwnerId] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [ownerPassword, setOwnerPassword] = useState("");
  const [ownerError, setOwnerError] = useState("");

  // Restock fields
  const [restockAmount, setRestockAmount] = useState("");

  // Aesthetic Alert and Custom Confirm Dialog States
  const [alertInfo, setAlertInfo] = useState<{ message: string; type: "success" | "error" | "info" } | null>(null);
  const [confirmModal, setConfirmModal] = useState<{ title: string; message: string; onConfirm: () => void } | null>(null);

  const showAlert = (message: string, type: "success" | "error" | "info" = "success") => {
    setAlertInfo({ message, type });
  };

  // Auto-dismiss notification toast
  React.useEffect(() => {
    if (!alertInfo) return;
    const timer = setTimeout(() => {
      setAlertInfo(null);
    }, 4500);
    return () => clearTimeout(timer);
  }, [alertInfo]);

  // Dynamic filter lists
  const activeProducts = useMemo(() => {
    return products.filter((p) => !p.deleted);
  }, [products]);

  const softDeletedProducts = useMemo(() => {
    return products.filter((p) => p.deleted);
  }, [products]);

  // Section 6: Dynamic Net Profit (Laba Bersih Dinamis) Calculation
  // Laba Bersih Dinamis = Sum of [ Quantity Sold * (Selling Price_dynamic - HPP_dynamic) ]
  // Where Selling Price_dynamic and HPP_dynamic are matched from the current live products list.
  const dynamicFinancialStats = useMemo(() => {
    let currentTotalOmzet = 0;
    let currentTotalHpp = 0;
    let dynamicLaba = 0; // Formula Section 6

    filteredOrders.forEach((ord) => {
      ord.items.forEach((item) => {
        // Find existing live product to get current dynamic financial rates
        const liveProd = products.find((p) => p.kode === item.kode);
        const liveHargaJual = liveProd ? liveProd.hargaJual : item.hargaJualSnapshot;
        const liveHpp = liveProd ? liveProd.hpp : item.hppSnapshot;

        currentTotalOmzet += item.quantity * liveHargaJual;
        currentTotalHpp += item.quantity * liveHpp;
        dynamicLaba += item.quantity * (liveHargaJual - liveHpp);
      });
    });

    // Also calculate the snapshot financial summary for comparison
    let snapOmzet = 0;
    let snapLaba = 0;
    filteredOrders.forEach((ord) => {
      snapOmzet += ord.totalHarga;
      snapLaba += ord.totalLaba;
    });

    return {
      dynamicOmzet: currentTotalOmzet,
      dynamicHpp: currentTotalHpp,
      dynamicLaba: dynamicLaba,
      snapOmzet,
      snapLaba,
    };
  }, [filteredOrders, products]);

  // Track remaining cup stores across all active products
  const totalRemainingCupSten = useMemo(() => {
    return activeProducts.reduce((sum, p) => sum + p.stok, 0);
  }, [activeProducts]);

  // Handle Add Product (Create - 3.1)
  const handleAddProduct = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError("");

    const normalizedKode = kode.trim().toUpperCase();
    if (normalizedKode.length < 2 || normalizedKode.length > 5) {
      setFormError("Kode Menu harus 2-5 karakter.");
      return;
    }

    if (!nama.trim()) {
      setFormError("Nama Menu tidak boleh kosong.");
      return;
    }

    const price = parseFloat(hargaJual);
    const cost = parseFloat(hpp);
    const initialStock = parseInt(stokAwal);

    if (isNaN(price) || price < 0) {
      setFormError("Harga Jual harus berupa angka positif.");
      return;
    }
    if (isNaN(cost) || cost < 0) {
      setFormError("Harga Modal (HPP) harus berupa angka positif.");
      return;
    }
    if (isNaN(initialStock) || initialStock < 0) {
      setFormError("Stok Awal harus berupa angka positif.");
      return;
    }

    // DUPLICATE KEY ERROR PREVENTION
    const isDuplicate = products.some((p) => p.kode.toUpperCase() === normalizedKode);
    if (isDuplicate) {
      setFormError(`Duplicate Key Error: Kode Menu "${normalizedKode}" sudah terdaftar di sistem. Gunakan inisial lain.`);
      return;
    }

    const newProduct: Product = {
      kode: normalizedKode,
      nama: nama.trim(),
      hargaJual: price,
      hpp: cost,
      stok: initialStock,
      deleted: false,
    };

    const updated = [...products, newProduct];
    onProductsUpdate(updated);
    saveStoredProducts(updated);
    showAlert(`Menu "${newProduct.nama}" (${newProduct.kode}) berhasil ditambahkan ke master menu!`, "success");

    // Reset fields & close
    setKode("");
    setNama("");
    setHargaJual("");
    setHpp("");
    setStokAwal("");
    setShowAddModal(false);
  };

  // Handle Edit Financials (Update - 3.3)
  const handleEditProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!showEditModal) return;
    setFormError("");

    const price = parseFloat(hargaJual);
    const cost = parseFloat(hpp);

    if (isNaN(price) || price < 0) {
      setFormError("Harga Jual harus berupa angka positif.");
      return;
    }
    if (isNaN(cost) || cost < 0) {
      setFormError("Harga Modal (HPP) harus berupa angka positif.");
      return;
    }

    const updated = products.map((p) => {
      if (p.kode === showEditModal.kode) {
        return {
          ...p,
          nama: nama.trim() || p.nama,
          hargaJual: price,
          hpp: cost,
        };
      }
      return p;
    });

    onProductsUpdate(updated);
    saveStoredProducts(updated);
    showAlert(`Detail menu "${showEditModal.nama}" berhasil diperbarui!`, "success");
    setShowEditModal(null);
  };

  // Handle Adjust Stock (3.3 - Atur Sisa Stok Cup)
  const handleRestock = (e: React.FormEvent) => {
    e.preventDefault();
    if (!showRestockModal) return;

    const amount = parseInt(restockAmount);
    if (isNaN(amount) || amount < 0) {
      showAlert("Masukkan sisa stok cup yang valid (minimal 0).", "error");
      return;
    }

    const updated = products.map((p) => {
      if (p.kode === showRestockModal.kode) {
        return {
          ...p,
          stok: amount,
        };
      }
      return p;
    });

    onProductsUpdate(updated);
    saveStoredProducts(updated);
    showAlert(`Stok menu "${showRestockModal.nama}" berhasil diatur menjadi ${amount} cup${amount === 0 ? " (HABIS)." : "."}`, "success");
    setShowRestockModal(null);
    setRestockAmount("");
  };

  // Handle Soft Delete (Delete - 3.4)
  const handleSoftDelete = (kodeProduct: string) => {
    const targetProd = products.find(p => p.kode === kodeProduct);
    const prodName = targetProd ? targetProd.nama : kodeProduct;

    setConfirmModal({
      title: "Konfirmasi Hapus Menu (Soft Delete)",
      message: `Apakah Anda yakin ingin menghapus menu "${prodName}" (${kodeProduct}) dari daftar penjualan Kasir?\n\n(Ini menerapkan Soft Delete sehingga data historis transaksi lama milik produk ini tidak akan rusak atau hilang dari sistem keuangan).`,
      onConfirm: () => {
        const updated = products.map((p) => {
          if (p.kode === kodeProduct) {
            return { ...p, deleted: true };
          }
          return p;
        });

        onProductsUpdate(updated);
        saveStoredProducts(updated);
        setConfirmModal(null);
        showAlert(`Menu "${prodName}" dinonaktifkan sementara dari kasir.`, "info");
      },
    });
  };

  // Handle Restore Soft Deleted Product
  const handleRestoreProduct = (kodeProduct: string) => {
    const targetProd = products.find(p => p.kode === kodeProduct);
    const prodName = targetProd ? targetProd.nama : kodeProduct;

    const updated = products.map((p) => {
      if (p.kode === kodeProduct) {
        return { ...p, deleted: false };
      }
      return p;
    });
    onProductsUpdate(updated);
    saveStoredProducts(updated);
    showAlert(`Menu "${prodName}" diaktifkan kembali secara normal!`, "success");
  };

  // Handle Add Cashier Employee
  const handleAddCashier = (e: React.FormEvent) => {
    e.preventDefault();
    setCashierError("");

    const normId = cashierId.trim().toLowerCase();
    const name = cashierName.trim();
    const password = cashierPassword.trim();

    if (!normId || !name || !password) {
      setCashierError("Semua field wajib diisi!");
      return;
    }

    if (normId === "owner") {
      setCashierError("ID 'owner' tidak diperbolehkan karena merupakan hak akses owner!");
      return;
    }

    if (cashiers.some((c) => c.id.toLowerCase() === normId)) {
      setCashierError(`ID Kasir '${normId}' sudah digunakan!`);
      return;
    }

    if (cashiers.some((c) => c.username.toLowerCase() === name.toLowerCase())) {
      setCashierError(`Nama Kasir '${name}' sudah digunakan!`);
      return;
    }

    const newCashier: CashierUser = {
      id: normId,
      username: name,
      password: password,
    };

    onCashiersUpdate([...cashiers, newCashier]);
    setShowAddCashierModal(false);
    setCashierId("");
    setCashierName("");
    setCashierPassword("");
    showAlert(`Karyawan kasir baru "${name}" berhasil didaftarkan!`, "success");
  };

  // Handle Edit Cashier Employee
  const handleEditCashier = (e: React.FormEvent) => {
    e.preventDefault();
    setCashierError("");

    if (!showEditCashierModal) return;

    const normId = showEditCashierModal.id;
    const name = cashierName.trim();
    const password = cashierPassword.trim();

    if (!name || !password) {
      setCashierError("Semua field wajib diisi!");
      return;
    }

    if (cashiers.some((c) => c.id !== normId && c.username.toLowerCase() === name.toLowerCase())) {
      setCashierError(`Nama Kasir '${name}' sudah digunakan oleh akun lain!`);
      return;
    }

    const updatedCashiers = cashiers.map((c) => {
      if (c.id === normId) {
        return {
          ...c,
          username: name,
          password: password,
        };
      }
      return c;
    });

    onCashiersUpdate(updatedCashiers);
    setShowEditCashierModal(null);
    setCashierName("");
    setCashierPassword("");
    showAlert(`Kredensial login "${name}" berhasil diperbarui!`, "success");
  };

  // Handle Delete Cashier Employee with security confirmation and minimum check
  const handleDeleteCashier = (idToDelete: string, usernameToDelete: string) => {
    if (cashiers.length <= 1) {
      showAlert("Gagal menghapus! Kasir minimal harus tersisa 1 agar transaksi tetap dapat diproses.", "error");
      return;
    }

    setConfirmModal({
      title: "Pecat & Hapus Karyawan Kasir",
      message: `Apakah Anda yakin ingin menghapus data karyawan kasir "${usernameToDelete}" (${idToDelete})? Karyawan bersangkutan tidak akan bisa login ke sistem POS lagi.`,
      onConfirm: () => {
        const updated = cashiers.filter((c) => c.id !== idToDelete);
        onCashiersUpdate(updated);
        setConfirmModal(null);
        showAlert(`Karyawan kasir "${usernameToDelete}" resmi dihapus dari sistem.`, "info");
      }
    });
  };

  // Handle Add Owner Account
  const handleAddOwner = (e: React.FormEvent) => {
    e.preventDefault();
    setOwnerError("");

    const normId = ownerId.trim().toLowerCase();
    const name = ownerName.trim();
    const password = ownerPassword.trim();

    if (!normId || !name || !password) {
      setOwnerError("Semua field wajib diisi!");
      return;
    }

    if (normId === "owner" && owners.some((o) => o.id === "owner")) {
      // Allow if ID differs
    }

    if (owners.some((o) => o.id.toLowerCase() === normId)) {
      setOwnerError(`ID Owner '${normId}' sudah digunakan!`);
      return;
    }

    // Also check cashier collision for login safety
    if (cashiers.some((c) => c.id.toLowerCase() === normId)) {
      setOwnerError(`ID '${normId}' sudah digunakan oleh staf kasir!`);
      return;
    }

    if (owners.some((o) => o.username.toLowerCase() === name.toLowerCase())) {
      setOwnerError(`Nama Owner '${name}' sudah digunakan!`);
      return;
    }

    const newOwner: OwnerUser = {
      id: normId,
      username: name,
      password: password,
    };

    onOwnersUpdate([...owners, newOwner]);
    setShowAddOwnerModal(false);
    setOwnerId("");
    setOwnerName("");
    setOwnerPassword("");
    showAlert(`Owner baru "${name}" berhasil didaftarkan!`, "success");
  };

  // Handle Edit Owner Account
  const handleEditOwner = (e: React.FormEvent) => {
    e.preventDefault();
    setOwnerError("");

    if (!showEditOwnerModal) return;

    const normId = showEditOwnerModal.id;
    const name = ownerName.trim();
    const password = ownerPassword.trim();

    if (!name || !password) {
      setOwnerError("Semua field wajib diisi!");
      return;
    }

    if (owners.some((o) => o.id !== normId && o.username.toLowerCase() === name.toLowerCase())) {
      setOwnerError(`Nama Owner '${name}' sudah digunakan oleh akun owner lain!`);
      return;
    }

    const updatedOwners = owners.map((o) => {
      if (o.id === normId) {
        return {
          ...o,
          username: name,
          password: password,
        };
      }
      return o;
    });

    onOwnersUpdate(updatedOwners);
    setShowEditOwnerModal(null);
    setOwnerName("");
    setOwnerPassword("");
    showAlert(`Kredensial login Owner "${name}" berhasil diperbarui!`, "success");
  };

  // Handle Delete Owner Account with security checking (at least 1 owner must remain)
  const handleDeleteOwner = (idToDelete: string, usernameToDelete: string) => {
    if (owners.length <= 1) {
      showAlert("Gagal menghapus! Minimal harus tersisa 1 akun Owner agar sistem manajerial tetap dapat diakses.", "error");
      return;
    }

    setConfirmModal({
      title: "Hapus Akun Owner",
      message: `Apakah Anda yakin ingin menghapus data pemilik/owner "${usernameToDelete}" (${idToDelete})? Akun ini tidak akan memiliki hak akses manajerial lagi.`,
      onConfirm: () => {
        const updated = owners.filter((o) => o.id !== idToDelete);
        onOwnersUpdate(updated);
        setConfirmModal(null);
        showAlert(`Akun Owner "${usernameToDelete}" berhasil dihapus.`, "info");
      }
    });
  };

  // Handle Reset Transactions and Financial Dashboard
  const handleResetTransactions = () => {
    setConfirmModal({
      title: "Reset Semua Laporan Keuangan?",
      message: "Perhatian: Tindakan ini akan menghapus semua log transaksi penjualan masuk secara permanen. Data histori omzet, laba bersih, dan grafik analitik akan di-reset ke nol. Apakah Anda yakin?",
      onConfirm: () => {
        onOrdersUpdate([]);
        saveStoredOrders([]);
        setConfirmModal(null);
        showAlert("Semua log data transaksi keuangan berhasil di-reset bersih!", "success");
      },
    });
  };

  // Standalone Comprehensive Report HTML/PDF Downloader
  const handleDownloadSalesPDF = () => {
    // Generate totals based on filtered orders
    const totalTransactions = filteredOrders.length;
    const totalCupsSold = filteredOrders.reduce((sum, o) => sum + o.items.reduce((s, it) => s + it.quantity, 0), 0);

    // Calculate Payment methods splits
    let countCash = 0, totalCash = 0;
    let countQris = 0, totalQris = 0;
    let countCampuran = 0, totalCampuran = 0, totalCampuranCash = 0, totalCampuranQris = 0;

    filteredOrders.forEach((o) => {
      if (o.metodePembayaran === "Cash") {
        countCash++;
        totalCash += o.totalHarga;
      } else if (o.metodePembayaran === "QRIS") {
        countQris++;
        totalQris += o.totalHarga;
      } else if (o.metodePembayaran === "Campuran") {
        countCampuran++;
        totalCampuran += o.totalHarga;
        const cashPortion = o.cashReceived || 0;
        totalCampuranCash += cashPortion;
        totalCampuranQris += (o.totalHarga - cashPortion);
      }
    });

    const totalIncome = dynamicFinancialStats.dynamicOmzet;
    const totalCost = dynamicFinancialStats.dynamicHpp;
    const totalProfit = dynamicFinancialStats.dynamicLaba;
    const profitMargin = totalIncome > 0 ? ((totalProfit / totalIncome) * 100).toFixed(1) : "0.0";

    const cashPercent = totalIncome > 0 ? ((totalCash / totalIncome) * 100).toFixed(0) : "0";
    const qrisPercent = totalIncome > 0 ? ((totalQris / totalIncome) * 100).toFixed(0) : "0";
    const campuranPercent = totalIncome > 0 ? ((totalCampuran / totalIncome) * 100).toFixed(0) : "0";

    // Build Product Sales Rows
    let productRows = "";
    products.forEach((p, idx) => {
      const soldItem = salesByProduct.find(s => s.kode === p.kode);
      const qtySold = soldItem ? soldItem.quantitySold : 0;
      const omzetProd = qtySold * p.hargaJual;
      const hppProd = qtySold * p.hpp;
      const labaProd = qtySold * (p.hargaJual - p.hpp);

      // Skip products that have never been sold and are deleted to show a clean screen
      if (qtySold === 0 && p.deleted) return;

      productRows += `
        <tr style="border-bottom: 1px solid #cbd5e1;">
          <td style="padding: 10px; font-weight: bold; text-align: center; border-right: 1px solid #e2e8f0;">${idx + 1}</td>
          <td style="padding: 10px; font-family: monospace; font-weight: bold; text-align: center; border-right: 1px solid #e2e8f0;">${p.kode}</td>
          <td style="padding: 10px; font-weight: bold; text-transform: uppercase; border-right: 1px solid #e2e8f0; text-align: left;">
            ${p.nama} ${p.deleted ? '<span style="font-size: 8px; color: #ef4444; border: 1.5px solid #fca5a5; padding: 1.5px 4.5px; border-radius: 4px; margin-left: 6px; font-family: sans-serif; font-weight: 900; background-color: #fef2f2;">NONAKTIF</span>' : ''}
          </td>
          <td style="padding: 10px; font-family: monospace; text-align: right; border-right: 1px solid #e2e8f0;">${formatRupiah(p.hargaJual)}</td>
          <td style="padding: 10px; font-family: monospace; text-align: right; color: #475569; border-right: 1px solid #e2e8f0;">${formatRupiah(p.hpp)}</td>
          <td style="padding: 10px; font-family: monospace; text-align: center; font-weight: bold; border-right: 1px solid #e2e8f0;">${p.stok} Cup</td>
          <td style="padding: 10px; font-family: monospace; text-align: center; font-weight: bold; color: #4f46e5; border-right: 1px solid #e2e8f0;">${qtySold} Cup</td>
          <td style="padding: 10px; font-family: monospace; text-align: right; font-weight: bold; border-right: 1px solid #e2e8f0;">${formatRupiah(omzetProd)}</td>
          <td style="padding: 10px; font-family: monospace; text-align: right; font-weight: bold; color: #059669;">${formatRupiah(labaProd)}</td>
        </tr>
      `;
    });

    if (products.length === 0) {
      productRows = `
        <tr>
          <td colspan="9" style="padding: 25px; text-align: center; color: #64748b; font-weight: bold;">
            Belum ada data variasi menu terdaftar di master produk.
          </td>
        </tr>
      `;
    }

    // Build Transaction Ledger Rows
    let txRows = "";
    filteredOrders.forEach((o, index) => {
      let itemsList = o.items.map(it => `${it.nama} (${it.quantity} Cup)`).join(", ");
      txRows += `
        <tr style="border-bottom: 1px solid #cbd5e1;">
          <td style="padding: 8px; font-family: monospace; font-weight: bold; text-align: center; border-right: 1px solid #e2e8f0;">${index + 1}</td>
          <td style="padding: 8px; font-family: monospace; font-weight: bold; text-align: center; border-right: 1px solid #e2e8f0;">${o.id}</td>
          <td style="padding: 8px; font-family: monospace; font-size: 11px; border-right: 1px solid #e2e8f0;">${new Date(o.tanggal).toLocaleString("id-ID")}</td>
          <td style="padding: 8px; text-transform: uppercase; font-weight: bold; border-right: 1px solid #e2e8f0;">${o.kasirnya}</td>
          <td style="padding: 8px; text-align: center; border-right: 1px solid #e2e8f0;">
            <span style="display: inline-block; padding: 2px 8px; border: 1.5px solid #000; border-radius: 4px; font-size: 10px; font-weight: bold; background: #e0e7ff; text-transform: uppercase; font-family: sans-serif;">
              ${o.metodePembayaran}
            </span>
          </td>
          <td style="padding: 8px; font-weight: bold; text-align: left; border-right: 1px solid #e2e8f0;">${itemsList}</td>
          <td style="padding: 8px; font-family: monospace; font-weight: bold; text-align: right; border-right: 1px solid #e2e8f0;">${formatRupiah(o.totalHarga)}</td>
          <td style="padding: 8px; font-family: monospace; font-weight: bold; text-align: right; color: #059669;">${formatRupiah(o.totalLaba)}</td>
        </tr>
      `;
    });

    if (filteredOrders.length === 0) {
      txRows = `
        <tr>
          <td colspan="8" style="padding: 30px; text-align: center; color: #94a3b8; font-weight: bold;">
            Belum ada transaksi checkout terekam di sistem POS.
          </td>
        </tr>
      `;
    }

    const currentDateStr = new Date().toLocaleString("id-ID", {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    });

    const htmlContent = `<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Laporan Hasil Penjualan Lengkap Uno Coffee Express</title>
  <style>
    @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;750;900&family=JetBrains+Mono:wght@400;700&display=swap');
    
    @media print {
      body {
        background: #fff !important;
        padding: 0 !important;
      }
      .no-print {
        display: none !important;
      }
      .page-break {
        page-break-before: always;
      }
    }

    body {
      font-family: 'Inter', sans-serif;
      background-color: #f8fafc;
      margin: 0;
      padding: 40px 20px;
      color: #0f172a;
    }

    .container {
      max-width: 1050px;
      margin: 0 auto;
      background: #ffffff;
      border: 4px solid #0f172a;
      border-radius: 16px;
      padding: 40px;
      box-shadow: 8px 8px 0px 0px rgba(15,23,42,1);
    }

    .font-brand {
      font-family: 'Inter', sans-serif;
      font-weight: 950;
      font-size: 26px;
      letter-spacing: -0.5px;
    }

    .font-mono {
      font-family: 'JetBrains Mono', monospace;
    }

    .grid-4 {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
      gap: 20px;
      margin-top: 30px;
    }

    .card {
      background: white;
      border: 3px solid #0f172a;
      border-radius: 12px;
      padding: 20px;
      box-shadow: 4px 4px 0px 0px rgba(15,23,42,1);
    }

    .table-container {
      overflow-x: auto;
      margin-top: 25px;
      border: 3px solid #0f172a;
      border-radius: 12px;
      box-shadow: 4px 4px 0px 0px rgba(15,23,42,1);
    }

    table {
      width: 100%;
      border-collapse: collapse;
      text-align: left;
    }

    th {
      background: #f1f5f9;
      border-bottom: 3px solid #0f172a;
      border-right: 1px solid #cbd5e1;
      padding: 12px 10px;
      font-weight: 900;
      text-transform: uppercase;
      font-size: 11px;
      letter-spacing: 0.5px;
      color: #0f172a;
    }

    .btn {
      background: #10b981;
      color: #000;
      border: 3px solid #0f172a;
      padding: 14px 28px;
      font-weight: 900;
      cursor: pointer;
      border-radius: 10px;
      text-transform: uppercase;
      font-size: 12px;
      letter-spacing: 1px;
      box-shadow: 4px 4px 0px 0px rgba(15,23,42,1);
      display: inline-flex;
      align-items: center;
      gap: 8px;
      font-family: sans-serif;
      transition: all 0.15s ease;
    }

    .btn:hover {
      transform: translate(2px, 2px);
      box-shadow: 2px 2px 0px 0px rgba(15,23,42,1);
    }
  </style>
</head>
<body onload="setTimeout(function(){ window.print(); }, 500);">
  <div style="max-width: 1050px; margin: 0 auto 20px auto; text-align: right;" class="no-print">
    <button class="btn" onclick="window.print();">🖨️ CETAK SEKARANG / SIMPAN LENGKAP KE PDF</button>
  </div>

  <div class="container">
    <!-- Branding Header -->
    <div style="display: flex; justify-content: space-between; align-items: start; border-b: 4px solid #0f172a; padding-bottom: 25px; border-bottom: 3px solid #0f172a; margin-bottom: 30px;">
      <div style="text-align: left;">
        <div class="font-brand" style="text-transform: uppercase; color: #000;">☕ UNO COFFEE EXPRESS</div>
        <div style="font-size: 11px; font-weight: bold; text-transform: uppercase; letter-spacing: 1px; color: #4f46e5; margin-top: 5px;">Sistem Keuangan Pos & Manajemen Laporan Owner</div>
        <div style="font-size: 11px; font-weight: 700; color: #475569; margin-top: 15px;">
          Dicetak Pada: <b style="color: #000;">${currentDateStr}</b>
          ${selectedCashier !== "Semua" ? `<br/>Petugas Kasir: <b style="color: #4f46e5; text-transform: uppercase;">${selectedCashier}</b>` : ""}
        </div>
      </div>
      <div style="text-align: right;">
        <span style="display: inline-block; padding: 6px 14px; background: #0f172a; color: #fff; font-weight: 900; border-radius: 8px; font-size: 11px; text-transform: uppercase; letter-spacing: 1px; border: 2px solid #0f172a;">
          LAPORAN BISNIS RESMI
        </span>
      </div>
    </div>

    <!-- KPI Metric Summary -->
    <h3 style="font-size: 15px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.5px; margin: 0; text-align: left;">📊 Metrik Kinerja Keuangan Ringkas</h3>
    <div class="grid-4" style="margin-top: 15px; margin-bottom: 40px;">
      <div class="card" style="border-color: #4f46e5; background: #e0e7ff;">
        <div style="font-size: 10px; font-weight: 900; color: #4338ca; text-transform: uppercase; letter-spacing: 0.5px; text-align: left;">Laba Bersih</div>
        <div class="font-mono" style="font-size: 20px; font-weight: 900; margin-top: 8px; color: #3730a3; text-align: left;">${formatRupiah(totalProfit)}</div>
      </div>
      <div class="card" style="border-color: #059669; background: #ecfdf5;">
        <div style="font-size: 10px; font-weight: 900; color: #047857; text-transform: uppercase; letter-spacing: 0.5px; text-align: left;">Total Omzet Kotor</div>
        <div class="font-mono" style="font-size: 20px; font-weight: 900; margin-top: 8px; color: #065f46; text-align: left;">${formatRupiah(totalIncome)}</div>
      </div>
      <div class="card" style="border-color: #ea580c; background: #fff7ed;">
        <div style="font-size: 10px; font-weight: 900; color: #c2410c; text-transform: uppercase; letter-spacing: 0.5px; text-align: left;">HPP / Modal Terbuku</div>
        <div class="font-mono" style="font-size: 20px; font-weight: 900; margin-top: 8px; color: #9a3412; text-align: left;">${formatRupiah(totalCost)}</div>
      </div>
      <div class="card" style="border-color: #d97706; background: #fef3c7;">
        <div style="font-size: 10px; font-weight: 900; color: #b45309; text-transform: uppercase; letter-spacing: 0.5px; text-align: left;">Rasio Efisiensi Bersih</div>
        <div class="font-mono" style="font-size: 20px; font-weight: 900; margin-top: 8px; color: #78350f; text-align: left;">${profitMargin}% <span style="font-size: 10px; font-weight: bold; font-family: sans-serif;">MARGIN</span></div>
      </div>
    </div>

    <!-- Quick Stats Breakdown Row -->
    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 30px; margin-bottom: 40px;">
      <!-- Inventory summary -->
      <div class="card" style="text-align: left;">
        <h4 style="font-size: 12px; font-weight: 900; text-transform: uppercase; margin: 0 0 15px 0; color: #000;">📦 Ketersediaan Unit & Penjualan Cup</h4>
        <div style="display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px dashed #e2e8f0; font-size: 12px;">
          <span>Total Transaksi Diproses:</span>
          <b class="font-mono">${totalTransactions} Kali Checkout</b>
        </div>
        <div style="display: flex; justify-content: space-between; padding: 10px 0; border-bottom: 1px dashed #e2e8f0; font-size: 12px;">
          <span>Sisa Total Stok Cup Global:</span>
          <b class="font-mono" style="color: #ca8a04;">${totalRemainingCupSten} Cup Sisa</b>
        </div>
        <div style="display: flex; justify-content: space-between; padding: 10px 0; font-size: 12px;">
          <span>Volume Minuman Terjual:</span>
          <b style="color: #4f46e5;" class="font-mono">+${totalCupsSold} Cup Penjualan</b>
        </div>
      </div>

      <!-- Payment Summary -->
      <div class="card" style="text-align: left;">
        <h4 style="font-size: 12px; font-weight: 900; text-transform: uppercase; margin: 0 0 15px 0; color: #000;">💳 Penerimaan Metode Pembayaran</h4>
        <div style="font-size: 11px; margin-bottom: 2px;">
          <div style="display: flex; justify-content: space-between; padding: 4px 0;">
            <span>Cash (${countCash} Txs):</span>
            <b class="font-mono">${formatRupiah(totalCash)}</b>
          </div>
          <div style="display: flex; justify-content: space-between; padding: 4px 0;">
            <span>QRIS (${countQris} Txs):</span>
            <b class="font-mono">${formatRupiah(totalQris)}</b>
          </div>
          <div style="display: flex; justify-content: space-between; padding: 4px 0; border-bottom: 1px dashed #cbd5e1; padding-bottom: 6px;">
            <span>Campuran (${countCampuran} Txs):</span>
            <b class="font-mono">${formatRupiah(totalCampuran)}</b>
          </div>
          <div style="display: flex; justify-content: space-between; padding: 4px 0; font-size: 9px; color: #64748b; padding-top: 6px;">
            <span>(Porsi Campuran)</span>
            <span>Uang Cash: <b>${formatRupiah(totalCampuranCash)}</b> | QRIS: <b>${formatRupiah(totalCampuranQris)}</b></span>
          </div>
        </div>
        
        <!-- Percentage indicator bar diagram block -->
        ${totalIncome > 0 ? `
          <div style="margin-top: 15px; display: flex; height: 22px; border-radius: 6px; overflow: hidden; border: 2px solid #0f172a;">
            ${countCash > 0 ? `<div style="width: ${cashPercent}%; background-color: #fca5a5; display: flex; align-items: center; justify-content: center; font-size: 9px; font-weight: bold; color: #000; overflow: hidden;" title="Cash Cepat">Cash (${cashPercent}%)</div>` : ''}
            ${countQris > 0 ? `<div style="width: ${qrisPercent}%; background-color: #818cf8; display: flex; align-items: center; justify-content: center; font-size: 9px; font-weight: bold; color: #000; overflow: hidden;" title="QRIS Lunas">QRIS (${qrisPercent}%)</div>` : ''}
            ${countCampuran > 0 ? `<div style="width: ${campuranPercent}%; background-color: #34d399; display: flex; align-items: center; justify-content: center; font-size: 9px; font-weight: bold; color: #000; overflow: hidden;" title="Mix Method">Mix (${campuranPercent}%)</div>` : ''}
          </div>
        ` : `
          <div style="margin-top: 15px; text-align: center; color: #94a3b8; padding: 6px; border: 2px dashed #cbd5e1; border-radius: 6px; font-weight: bold; font-size: 10px;">Belum ada omset penjualan terekam</div>
        `}
      </div>
    </div>

    <!-- Product menu performance table -->
    <h3 style="font-size: 15px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.5px; margin: 40px 0 0 0; text-align: left;">🍵 Kinerja Penjualan Menu & Inventori Cup</h3>
    <div class="table-container">
      <table>
        <thead>
          <tr>
            <th style="width: 5%; text-align: center;">No.</th>
            <th style="width: 10%; text-align: center;">Kode</th>
            <th style="width: 25%; text-align: left;">Nama Menu Minuman</th>
            <th style="width: 12%; text-align: right;">Harga Jual</th>
            <th style="width: 12%; text-align: right;">Modal HPP</th>
            <th style="width: 10%; text-align: center;">Stok Sisa</th>
            <th style="width: 10%; text-align: center;">Kuantitas Rilis</th>
            <th style="width: 13%; text-align: right;">Total Omzet</th>
            <th style="width: 13%; text-align: right;">Laba Terakumulasi</th>
          </tr>
        </thead>
        <tbody>
          ${productRows}
        </tbody>
      </table>
    </div>

    <!-- Transaction receipt log history - Page Break for beautiful paper physical printed layouts -->
    <div class="page-break"></div>
    
    <h3 style="font-size: 15px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.5px; margin: 40px 0 0 0; text-align: left;">📜 Log Berkas Transaksi Penjualan Terperinci</h3>
    <p style="font-size: 11px; color: #64748b; margin-top: 5px; font-weight: bold; text-align: left;">Seluruh riwayat pembayaran sukses, cara bayar, nominal cash, dan petugas kasir yang terdokumentasi.</p>
    
    <div class="table-container" style="margin-top: 15px;">
      <table>
        <thead>
          <tr>
            <th style="width: 5%; text-align: center;">No.</th>
            <th style="width: 12%; text-align: center;">ID Transaksi</th>
            <th style="width: 18%; text-align: left;">Tanggal & Jam Transaksi</th>
            <th style="width: 12%; text-align: left;">Petugas Kasir</th>
            <th style="width: 12%; text-align: center;">Cara Bayar</th>
            <th style="width: 25%; text-align: left;">Item Menu Minuman Belanjaan</th>
            <th style="width: 13%; text-align: right;">Omzet Checkout</th>
            <th style="width: 13%; text-align: right;">Nilai Laba</th>
          </tr>
        </thead>
        <tbody>
          ${txRows}
        </tbody>
      </table>
    </div>

    <!-- Authorizations bottom block -->
    <div style="margin-top: 60px; display: grid; grid-template-columns: 1fr 1fr; gap: 40px; text-align: center; font-size: 12px;">
      <div>
        <div style="color: #64748b; font-weight: bold; margin-bottom: 70px; text-transform: uppercase; letter-spacing: 0.5px;">Diverifikasi & Diproses Oleh,</div>
        <div style="font-weight: 900; text-decoration: underline; text-transform: uppercase; color: #000;">STAFF POS KAUNTER (SISTEM)</div>
        <div style="font-size: 10px; color: #64748b; margin-top: 4px; font-family: monospace;">Sistem Database Log Lokal</div>
      </div>
      <div>
        <div style="color: #64748b; font-weight: bold; margin-bottom: 70px; text-transform: uppercase; letter-spacing: 0.5px;">Ditinjau & Disetujui Oleh,</div>
        <div style="font-weight: 900; text-decoration: underline; text-transform: uppercase; color: #000;">OWNER UNO COFFEE</div>
        <div style="font-size: 10px; color: #64748b; margin-top: 4px; font-family: monospace;">Pemilik Hak Dashboard Utama</div>
      </div>
    </div>
  </div>
</body>
</html>`;

    const blob = new Blob([htmlContent], { type: "text/html;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    const fileDateFormat = new Date().toISOString().split('T')[0];
    link.setAttribute("download", `laporan_penjualan_lengkap_unocoffee_${fileDateFormat}.html`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    showAlert("File Laporan Penjualan Lengkap berhasil diunduh! 📄 Silahkan cetak atau simpan ke PDF.", "success");
  };

  // Calculate Product Specific statistics for dashboard charts
  const salesByProduct = useMemo(() => {
    const counts: Record<string, number> = {};
    activeProducts.forEach((p) => {
      counts[p.kode] = 0;
    });

    filteredOrders.forEach((o) => {
      o.items.forEach((it) => {
        if (counts[it.kode] !== undefined) {
          counts[it.kode] += it.quantity;
        } else {
          counts[it.kode] = it.quantity;
        }
      });
    });

    return Object.entries(counts).map(([kode, qty]) => {
      const prod = products.find((p) => p.kode === kode);
      return {
        kode,
        nama: prod ? prod.nama : kode,
        quantitySold: qty,
      };
    }).sort((a, b) => b.quantitySold - a.quantitySold);
  }, [filteredOrders, activeProducts, products]);

  return (
    <div id="owner-panel" className="min-h-screen bg-slate-50 text-slate-900 flex flex-col font-sans">
      {/* Header bar */}
      <header className="bg-slate-900 text-white px-6 py-4 border-b-4 border-slate-900 flex items-center justify-between shadow-[0_4px_0_0_rgba(15,23,42,0.15)]">
        <div className="flex items-center gap-3">
          <div className="bg-indigo-600 p-2.5 rounded-xl text-white border-2 border-slate-900 shadow-[2px_2px_0px_0px_white]">
            <Coffee className="w-6 h-6 stroke-[2.5]" />
          </div>
          <div>
            <h1 className="text-xl font-display font-black leading-none uppercase tracking-tight">Uno Coffee Express</h1>
            <p className="text-xs text-indigo-200 mt-1 font-mono font-bold uppercase tracking-wider">DASHBOARD OWNER </p>
          </div>
        </div>

        <div className="flex items-center gap-4">
          <span 
            className="hidden sm:inline-block px-3 py-1 rounded-md text-xs font-black border-2 border-slate-900 shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] uppercase tracking-wider font-mono"
            style={{ backgroundColor: "#4f39f6", color: "#ffa141" }}
          >
            👑 Hak Akses Penuh: Owner
          </span>
          <button
            onClick={onLogout}
            className="flex items-center gap-2 bg-rose-500 hover:bg-rose-600 text-white border-2 border-slate-900 px-3.5 py-1.5 rounded-lg text-xs font-black uppercase tracking-wider transition-all shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]"
          >
            <LogOut className="w-4 h-4 text-white" />
            <span>Keluar</span>
          </button>
        </div>
      </header>

      {/* Main Inner Section */}
      <div className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 space-y-6">
        {/* Navigation Tabs bar */}
        <div className="flex flex-wrap gap-2.5 bg-white p-2.5 border-2 border-slate-900 rounded-xl shadow-[4px_4px_0px_0px_rgba(15,23,42,1)]">
          <button
            onClick={() => setActiveTab("dashboard")}
            className={`px-4 py-2.5 font-display text-xs font-black uppercase tracking-wider rounded-lg border-2 transition-all cursor-pointer ${
              activeTab === "dashboard"
                ? "bg-indigo-600 text-white border-slate-900 shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]"
                : "bg-white text-slate-700 border-transparent hover:bg-slate-50 hover:border-slate-900"
            }`}
          >
            <span className="flex items-center gap-2">
              <TrendingUp className="w-4.5 h-4.5 stroke-[2.5]" />
              Dashboard Analitik
            </span>
          </button>
          <button
            id="product-mgmt-tab"
            onClick={() => setActiveTab("manajemen")}
            className={`px-4 py-2.5 font-display text-xs font-black uppercase tracking-wider rounded-lg border-2 transition-all cursor-pointer ${
              activeTab === "manajemen"
                ? "bg-indigo-600 text-white border-slate-900 shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]"
                : "bg-white text-slate-700 border-transparent hover:bg-slate-50 hover:border-slate-900"
            }`}
          >
            <span className="flex items-center gap-2">
              <ClipboardList className="w-4.5 h-4.5 stroke-[2.5]" />
              Manajemen Produk & Stok
            </span>
          </button>
          <button
            onClick={() => setActiveTab("laporan")}
            className={`px-4 py-2.5 font-display text-xs font-black uppercase tracking-wider rounded-lg border-2 transition-all cursor-pointer ${
              activeTab === "laporan"
                ? "bg-indigo-600 text-white border-slate-900 shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]"
                : "bg-white text-slate-700 border-transparent hover:bg-slate-50 hover:border-slate-900"
            }`}
          >
            <span className="flex items-center gap-2">
              <History className="w-4.5 h-4.5 stroke-[2.5]" />
              Laporan Penjualan (Pencatatan)
            </span>
          </button>
          <button
            id="login-settings-tab"
            onClick={() => setActiveTab("pengaturan_login")}
            className={`px-4 py-2.5 font-display text-xs font-black uppercase tracking-wider rounded-lg border-2 transition-all cursor-pointer ${
              activeTab === "pengaturan_login"
                ? "bg-indigo-600 text-white border-slate-900 shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]"
                : "bg-white text-slate-700 border-transparent hover:bg-slate-50 hover:border-slate-900"
            }`}
          >
            <span className="flex items-center gap-2">
              <KeyRound className="w-4.5 h-4.5 stroke-[2.5]" />
              Pengaturan Login
            </span>
          </button>
        </div>

        {activeTab !== "manajemen" && activeTab !== "pengaturan_login" && (
          <div className="bg-white p-3.5 border-2 border-slate-900 rounded-xl shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] flex flex-col md:flex-row items-start md:items-center justify-between gap-4 mt-4">
            <div className="flex items-center gap-2">
              <div className="p-2 bg-indigo-50 border border-indigo-200 text-indigo-600 rounded-lg">
                <User className="w-5 h-5 stroke-[2.5]" />
              </div>
              <div>
                <h4 className="text-xs font-black text-slate-900 uppercase">Filter Laporan Petugas</h4>
                <p className="text-[10px] text-slate-500 font-bold uppercase tracking-wider">Memilah omzet & log transaksi berdasarkan kasir aktif</p>
              </div>
            </div>
            <div className="flex flex-wrap gap-1.5 w-full md:w-auto">
              {["Semua", ...cashiers.map(c => c.username)].map((kasir) => (
                <button
                  key={kasir}
                  onClick={() => setSelectedCashier(kasir)}
                  className={`px-3 py-1.5 font-mono text-[10px] font-black uppercase tracking-wider rounded border-2 transition-all cursor-pointer ${
                    selectedCashier === kasir
                      ? "bg-indigo-600 text-white border-slate-900 shadow-[1.5px_1.5px_0px_0px_rgba(15,23,42,1)]"
                      : "bg-slate-50 text-slate-700 border-slate-900 shadow-[1.5px_1.5px_0px_0px_rgba(15,23,42,1)] hover:bg-white"
                  }`}
                >
                  {kasir === "Semua" ? "✨ Semua Kasir" : `👤 ${kasir}`}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Tab 1: Dasbor Keuangan & Analitik Laba Bersih Dinamis */}
        {activeTab === "dashboard" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900 text-white rounded-xl p-5 border-2 border-slate-900 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)]">
              <div>
                <h2 className="text-lg font-display font-black uppercase tracking-tight text-white flex items-center gap-2">
                  📊 Dashboard Analitik
                </h2>
                <p className="text-xs text-indigo-200 mt-1 font-semibold">
                  Memantau total omzet, laba bersih, serta persentase margin keuntungan murni.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 self-stretch sm:self-auto w-full sm:w-auto">
                <button
                  id="download-report-btn"
                  onClick={handleDownloadSalesPDF}
                  className="bg-emerald-500 hover:bg-emerald-600 text-slate-950 text-xs font-black py-2.5 px-4 rounded-lg shadow-[2px_2px_0px_0px_white] hover:scale-[1.02] border-2 border-slate-950 transition-all flex items-center gap-1.5 justify-center cursor-pointer uppercase tracking-wider font-display"
                >
                  <Download className="w-4 h-4 stroke-[3]" />
                  Unduh Laporan PDF
                </button>

                <button
                  id="reset-dashboard-btn"
                  onClick={handleResetTransactions}
                  className="bg-rose-500 hover:bg-rose-600 text-white text-xs font-black py-2.5 px-4 rounded-lg shadow-[2px_2px_0px_0px_white] hover:scale-[1.02] border-2 border-slate-950 transition-all flex items-center gap-1.5 justify-center cursor-pointer uppercase tracking-wider"
                >
                  <RefreshCcw className="w-4 h-4 stroke-[3]" />
                  Reset Keuangan
                </button>
              </div>
            </div>

            {/* Metric Board Info Cards */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              {/* Dynamic Net Profit Card as calculated by formulation on PRD page 3 */}
              <div className="bg-white rounded-xl p-6 border-2 border-slate-900 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] relative overflow-hidden">
                <div className="absolute top-0 right-0 p-3 bg-indigo-500/10 rounded-bl-xl border-l-2 border-b-2 border-slate-900">
                  <DollarSign className="w-6 h-6 text-indigo-600 stroke-[2.5]" />
                </div>
                <p className="text-xs font-black text-slate-500 uppercase tracking-widest font-display">
                  Laba Bersih
                </p>
                <h3 className="text-2xl font-black text-indigo-600 mt-2 font-display">
                  {formatRupiah(dynamicFinancialStats.dynamicLaba)}
                </h3>
              </div>

              {/* Dynamic Revenue Ledger */}
              <div className="bg-white rounded-xl p-6 border-2 border-slate-900 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] relative overflow-hidden">
                <div className="absolute top-0 right-0 p-3 bg-emerald-500/10 rounded-bl-xl border-l-2 border-b-2 border-slate-900">
                  <TrendingUp className="w-6 h-6 text-emerald-600 stroke-[2.5]" />
                </div>
                <p className="text-xs font-black text-slate-500 uppercase tracking-widest font-display">
                  Omzet Penjualan
                </p>
                <h3 className="text-2xl font-black text-slate-900 mt-2 font-display">
                  {formatRupiah(dynamicFinancialStats.dynamicOmzet)}
                </h3>
              </div>

              {/* Total Active Inventory Sisa Cups */}
              <div className="bg-white rounded-xl p-6 border-2 border-slate-900 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] relative overflow-hidden">
                <div className="absolute top-0 right-0 p-3 bg-amber-500/10 rounded-bl-xl border-l-2 border-b-2 border-slate-900">
                  <Package className="w-6 h-6 text-amber-600 stroke-[2.5]" />
                </div>
                <p className="text-xs font-black text-slate-500 uppercase tracking-widest font-display">
                  Sisa Total Stok Cup
                </p>
                <h3 className="text-2xl font-black text-slate-900 mt-2 font-display">
                  {totalRemainingCupSten} <span className="text-xs text-slate-500 font-extrabold uppercase">Cups Tersedia</span>
                </h3>
              </div>
            </div>

            {/* Cashier Comparisons Bento Card */}
            <div className="bg-white rounded-xl p-6 border-2 border-slate-900 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)]">
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 border-b-2 border-slate-100 pb-4 mb-4">
                <div>
                  <h3 className="font-display font-black text-sm text-slate-900 uppercase tracking-wide flex items-center gap-2">
                    👥 Performa Kerja Petugas Kasir (Real-Time)
                  </h3>
                  <p className="text-[11px] text-slate-500 font-semibold mt-0.5">
                    Perbandingan langsung omzet, laba bersih, volume transaksi, dan sisa cup dari seluruh petugas kasir aktif hari ini.
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {cashiers.map((c, idx) => {
                  const stats = cashierStats[c.username] || { totalOmzet: 0, totalLaba: 0, totalOrders: 0, totalCups: 0 };
                  const bgColors = [
                    "bg-amber-50/45",
                    "bg-emerald-50/45",
                    "bg-indigo-50/45",
                    "bg-purple-50/45",
                    "bg-sky-50/45",
                  ];
                  const badgeColors = [
                    "bg-amber-200/60",
                    "bg-emerald-200/60",
                    "bg-indigo-200/60",
                    "bg-purple-200/60",
                    "bg-sky-200/60",
                  ];
                  const bulletColors = [
                    "bg-amber-500",
                    "bg-emerald-500",
                    "bg-indigo-500",
                    "bg-purple-500",
                    "bg-sky-500",
                  ];
                  const colorIdx = idx % bgColors.length;

                  return (
                    <div key={c.id} className={`p-4 rounded-xl border-2 border-slate-900 ${bgColors[colorIdx]} space-y-3 relative overflow-hidden`}>
                      <div className={`absolute top-0 right-0 p-2 ${badgeColors[colorIdx]} border-l-2 border-b-2 border-slate-900 font-mono text-[9px] font-black uppercase text-slate-900 rounded-bl-lg`}>
                        {c.id}
                      </div>
                      <div>
                        <h4 className="font-black text-xs text-slate-900 uppercase tracking-wider flex items-center gap-1.5">
                          <span className={`w-2.5 h-2.5 rounded-full ${bulletColors[colorIdx]} animate-pulse`}></span>
                          👤 {c.username}
                        </h4>
                        <p className="text-[10px] text-slate-500 font-bold uppercase mt-0.5 font-mono">ID: {c.id}</p>
                      </div>
                      <div className="grid grid-cols-3 gap-2 text-center pt-1">
                        <div className="bg-white p-2 rounded border-2 border-slate-950 shadow-[1px_1px_0px_0px_rgba(15,23,42,1)]">
                          <p className="text-[9px] text-slate-500 font-black uppercase">Transaksi</p>
                          <p className="font-mono text-xs font-black text-slate-900 mt-1">{stats.totalOrders}x</p>
                        </div>
                        <div className="bg-white p-2 rounded border-2 border-slate-950 shadow-[1px_1px_0px_0px_rgba(15,23,42,1)]">
                          <p className="text-[9px] text-slate-500 font-black uppercase">Omzet</p>
                          <p className="font-mono text-[10px] font-black text-slate-950 mt-1">{formatRupiah(stats.totalOmzet)}</p>
                        </div>
                        <div className="bg-white p-2 rounded border-2 border-slate-950 shadow-[1px_1px_0px_0px_rgba(15,23,42,1)]">
                          <p className="text-[9px] text-slate-500 font-black uppercase">Laba Bersih</p>
                          <p className="font-mono text-[10px] font-black text-emerald-600 mt-1">{formatRupiah(stats.totalLaba)}</p>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Visual Charts and Trends (Pure custom designed interactive SVG Charts) */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              {/* Chart 1: Volume Penjualan Per Menu */}
              <div className="bg-white rounded-xl p-6 border-2 border-slate-900 shadow-[6px_6px_0px_0px_rgba(15,23,42,1)] space-y-4">
                <div>
                  <h3 className="font-display font-black text-base text-slate-900 uppercase tracking-wide">
                    📊 Volume Penjualan Terlaris (Cup Terjual)
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 font-semibold">
                    Data harian diperoleh dari slip transaksi real-time.
                  </p>
                </div>

                {/* Plain Horizontal Visual Bar lines for elegant data display */}
                <div className="space-y-4 pt-2">
                  {salesByProduct.map((it) => {
                    const maxSold = Math.max(...salesByProduct.map(s => s.quantitySold), 1);
                    const pct = (it.quantitySold / maxSold) * 100;
                    const linkedProduct = products.find(p => p.kode === it.kode);
                    const isLow = linkedProduct ? (linkedProduct.stok < 10) : false;

                    return (
                      <div key={it.kode} className="space-y-1 bg-slate-50 p-3 rounded-lg border-2 border-slate-900 shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]">
                        <div className="flex justify-between items-center text-xs">
                          <div className="flex items-center gap-2">
                            <span className="font-mono font-black bg-slate-900 text-white px-2 py-0.5 rounded text-[10px] border border-slate-950">
                              {it.kode}
                            </span>
                            <span className="font-black text-slate-900 uppercase font-display">{it.nama}</span>
                          </div>
                          <span className="font-mono font-black text-indigo-600 uppercase tracking-wider">{it.quantitySold} Cup terjual</span>
                        </div>
                        <div className="flex items-center gap-2 pt-1.5">
                          <div className="flex-1 bg-slate-200 rounded-full h-3.5 overflow-hidden border border-slate-300">
                            <div
                              style={{ width: `${pct}%` }}
                              className="bg-indigo-600 h-full rounded-full transition-all duration-500"
                            ></div>
                          </div>
                          {isLow && (
                            <span className="text-[9px] bg-rose-500 text-white border border-slate-900 px-1.5 rounded-full font-black uppercase tracking-wider animate-pulse">
                              RESTOCK!
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                  {salesByProduct.length === 0 && (
                    <p className="text-center py-8 text-xs text-slate-400 font-extrabold uppercase">Belum ada data penjualan tercatat.</p>
                  )}
                </div>
              </div>

              {/* Chart 2: Analitik Profitabilitas Margin Produk */}
              <div className="bg-white rounded-xl p-6 border-2 border-slate-900 shadow-[6px_6px_0px_0px_rgba(15,23,42,1)] space-y-4">
                <div>
                  <h3 className="font-display font-black text-base text-slate-900 uppercase tracking-wide">
                    💰 Analitik Profitabilitas Margin Produk
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 font-semibold">
                    Memantau margin keuntungan harian.
                  </p>
                </div>

                <div className="space-y-3.5 pt-2">
                  {activeProducts.map((p) => {
                    const margin = p.hargaJual - p.hpp;
                    const marginPct = ((margin / p.hargaJual) * 100).toFixed(0);

                    return (
                      <div key={p.kode} className="p-3 bg-slate-50 border-2 border-slate-900 rounded-lg flex items-center justify-between gap-4 shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] font-mono font-black bg-slate-900 text-white px-1.5 rounded">
                              {p.kode}
                            </span>
                            <span className="text-xs font-black text-slate-900 uppercase font-display">{p.nama}</span>
                          </div>
                          <div className="text-[10px] text-slate-500 mt-1 space-x-2 font-mono font-bold">
                            <span>Jual: <b className="text-emerald-700 font-black">{formatRupiah(p.hargaJual)}</b></span>
                            <span>Cost: <b className="text-rose-600 font-black">{formatRupiah(p.hpp)}</b></span>
                          </div>
                        </div>

                        <div className="text-right">
                          <span className="text-xs font-black text-indigo-600 font-mono block">
                            +{formatRupiah(margin)}
                          </span>
                          <span className="text-[9px] bg-white border-2 border-slate-900 text-indigo-700 font-black px-1.5 py-0.5 rounded-full mt-1.5 inline-block uppercase tracking-wider">
                            Margin {marginPct}%
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Tab 2: Manajemen Produk / CRUD Dynamic Stock Table (Owner Side) */}
        {activeTab === "manajemen" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900 text-white rounded-xl p-5 border-2 border-slate-900 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)]">
              <div>
                <h2 className="text-lg font-display font-black uppercase tracking-tight text-white flex items-center gap-2">
                  📦 Gudang Master Menu & Sisa Stok
                </h2>
                <p className="text-xs text-indigo-200 mt-1 font-semibold">
                  Dapat Menambahkan menu baru, sesuaikan harga operasional pasar, atau tambahkan stok harian.
                </p>
              </div>

              <button
                id="add-new-menu-btn"
                onClick={() => {
                  setKode("");
                  setNama("");
                  setHargaJual("");
                  setHpp("");
                  setStokAwal("");
                  setFormError("");
                  setShowAddModal(true);
                }}
                className="bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-black py-2.5 px-4 rounded-lg shadow-[2px_2px_0px_0px_white] hover:scale-[1.02] border-2 border-slate-950 transition-all flex items-center gap-1.5 self-stretch sm:self-auto justify-center cursor-pointer uppercase tracking-wider"
              >
                <Plus className="w-4 h-4 stroke-[3]" />
                Tambah Menu Baru
              </button>
            </div>

            {/* Central Database Table */}
            <div className="bg-white rounded-xl border-2 border-slate-900 shadow-[6px_6px_0px_0px_rgba(15,23,42,1)] overflow-hidden">
              <div className="overflow-x-auto">
                <table id="products-table-owner" className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-900 border-b-2 border-slate-900 text-xs font-display font-black text-white uppercase tracking-wider">
                      <th className="p-4 w-16">Kode</th>
                      <th className="p-4">Nama Menu</th>
                      <th className="p-4 text-right">Harga Jual</th>
                      <th className="p-4 text-right">Harga Modal (HPP)</th>
                      <th className="p-4 text-right">Margin Bersih</th>
                      <th className="p-4 text-center">Status Sisa Stok</th>
                      <th className="p-4 text-center w-52">Aksi Manajerial</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y-2 divide-slate-200 text-xs">
                    {activeProducts.map((p) => {
                      const isLowStock = p.stok < 10 && p.stok > 0;
                      const isOutOfStock = p.stok === 0;
                      const marginValue = p.hargaJual - p.hpp;

                      return (
                        <tr
                          key={p.kode}
                          className={`hover:bg-slate-50 transition-colors ${
                            isOutOfStock ? "bg-rose-50/40" : ""
                          }`}
                        >
                          {/* Kode Pill */}
                          <td className="p-4 font-mono font-black text-slate-900">
                            <span className="bg-slate-900 text-white px-2 py-1 rounded-md block text-center border-2 border-slate-950 shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] text-[10px]">
                              {p.kode}
                            </span>
                          </td>

                          {/* Nama */}
                          <td className="p-4 font-black text-slate-900 uppercase font-display">{p.nama}</td>

                          {/* Harga Jual */}
                          <td className="p-4 text-right font-mono font-black text-slate-900">
                            {formatRupiah(p.hargaJual)}
                          </td>

                          {/* HPP */}
                          <td className="p-4 text-right font-mono font-bold text-slate-500">
                            {formatRupiah(p.hpp)}
                          </td>

                          {/* Margin */}
                          <td className="p-4 text-right font-mono text-emerald-700 font-extrabold text-sm">
                            +{formatRupiah(marginValue)}
                          </td>

                          {/* Dynamic Stocks Column with alerts as of 3.2 */}
                          <td className="p-4 text-center">
                            <div className="flex justify-center">
                              {isOutOfStock ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-rose-500 text-white border-2 border-slate-900 rounded-md font-black uppercase text-[9px] tracking-wider animate-pulse">
                                  <AlertTriangle className="w-3 h-3" />
                                  Habis (0 Cup)
                                </span>
                              ) : isLowStock ? (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-amber-400 text-slate-950 border-2 border-slate-900 rounded-md font-black uppercase text-[9px] tracking-wider animate-pulse">
                                  <AlertTriangle className="w-3 h-3" />
                                  Kritis ({p.stok} Cup)
                                </span>
                              ) : (
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 bg-emerald-400 text-slate-950 border-2 border-slate-900 rounded-md font-black uppercase text-[9px] tracking-wider">
                                  <Check className="w-3 h-3 text-slate-950 stroke-[3]" />
                                  Aman ({p.stok} Cup)
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Unified actions panel */}
                          <td className="p-4">
                            <div className="flex items-center justify-center gap-2">
                              {/* Tambah Stok button */}
                              <button
                                onClick={() => {
                                  setShowRestockModal(p);
                                  setRestockAmount("");
                                }}
                                className="bg-indigo-600 hover:bg-indigo-700 text-white border-2 border-slate-950 px-2.5 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] cursor-pointer"
                                title="Tambah Stok Cup"
                              >
                                <span>Restock</span>
                              </button>

                              {/* Edit financials Info */}
                              <button
                                onClick={() => {
                                  setNama(p.nama);
                                  setHargaJual(String(p.hargaJual));
                                  setHpp(String(p.hpp));
                                  setFormError("");
                                  setShowEditModal(p);
                                }}
                                className="p-1.5 bg-amber-400 hover:bg-amber-500 text-slate-950 border-2 border-slate-950 rounded-lg transition shadow-[1.5px_1.5px_0px_0px_rgba(15,23,42,1)] cursor-pointer"
                                title="Edit Info & Keuangan"
                              >
                                <Edit3 className="w-3.5 h-3.5 stroke-[2.5]" />
                              </button>

                              {/* Soft Delete */}
                              <button
                                onClick={() => handleSoftDelete(p.kode)}
                                className="p-1.5 bg-rose-500 hover:bg-rose-600 text-white border-2 border-slate-950 rounded-lg transition shadow-[1.5px_1.5px_0px_0px_rgba(15,23,42,1)] cursor-pointer"
                                title="Arsipkan Menu"
                              >
                                <Trash className="w-3.5 h-3.5 whitespace-nowrap" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })}

                    {activeProducts.length === 0 && (
                      <tr>
                        <td colSpan={7} className="p-12 text-center text-slate-400 font-extrabold uppercase tracking-wide">
                          Tidak ada produk aktif. Klik tombol di kanan atas untuk membuat menu baru.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Soft Deleted Archive Area (Keeps histories intact!) */}
            {softDeletedProducts.length > 0 && (
              <div className="bg-slate-100 rounded-xl p-6 border-2 border-dashed border-slate-400 space-y-4">
                <div>
                  <h3 className="font-display font-black text-base text-slate-800 flex items-center gap-2 uppercase tracking-wide">
                    <History className="w-5 h-5 stroke-[2.5]" />
                    Arsip Menu Soft Delete ({softDeletedProducts.length})
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 font-semibold leading-relaxed">
                    Menu-menu berikut disembunyikan dari layar transaksi Kasir agar tidak dapat dibeli lagi, namun histori laporan penjualan lama yang menggunakan menu ini tetap utuh dan aman untuk pencatatan rugi-laba.
                  </p>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {softDeletedProducts.map((p) => (
                    <div
                      key={p.kode}
                      className="p-4 bg-white border-2 border-slate-900 rounded-xl flex items-center justify-between shadow-[3px_3px_0px_0px_rgba(15,23,42,1)]"
                    >
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-black text-[10px] bg-slate-200 text-slate-800 px-1.5 rounded border border-slate-300">
                            {p.kode}
                          </span>
                          <span className="text-xs font-black text-slate-900 uppercase font-display">{p.nama}</span>
                        </div>
                        <p className="text-[10px] text-slate-500 mt-1.5 font-bold font-mono">
                          Harga Jual Terakhir: {formatRupiah(p.hargaJual)}
                        </p>
                      </div>

                      <button
                        onClick={() => handleRestoreProduct(p.kode)}
                        className="bg-emerald-400 hover:bg-emerald-500 border-2 border-slate-900 px-3.5 py-1.5 rounded-lg text-xs font-black text-slate-950 transition-all shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] uppercase tracking-wider cursor-pointer"
                      >
                        Pulihkan Menu
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Employee Authorization & Cashier Login Settings */}
        {activeTab === "pengaturan_login" && (
          <div className="space-y-6">
            {/* Otorisasi Karyawan & Sistem Login Kasir Card */}
            <div className="bg-white rounded-xl border-2 border-slate-900 shadow-[6px_6px_0px_0px_rgba(15,23,42,1)] overflow-hidden">
              <div className="bg-slate-900 p-5 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b-2 border-slate-955">
                <div>
                  <h3 className="text-sm font-display font-black uppercase tracking-tight text-white flex items-center gap-2">
                    👥 Otorisasi Karyawan & Sistem Login Kasir
                  </h3>
                  <p className="text-[11px] text-indigo-200 mt-0.5 font-semibold">
                    Tambah kasir baru, pecat karyawan, atau atur & ubah kata sandi login di bawah ini.
                  </p>
                </div>
                <button
                  id="add-cashier-btn"
                  onClick={() => {
                    setCashierId("");
                    setCashierName("");
                    setCashierPassword("");
                    setCashierError("");
                    setShowAddCashierModal(true);
                  }}
                  className="bg-emerald-500 hover:bg-emerald-600 text-white text-[10px] font-mono font-black py-2 px-3 border-2 border-slate-955 rounded-lg shadow-[2px_2px_0px_0px_white] hover:scale-[1.02] transition-all flex items-center gap-1.5 cursor-pointer uppercase tracking-wider"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[3]" />
                  Tambah Karyawan
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b-2 border-slate-200 text-[10px] font-mono font-black text-slate-700 uppercase tracking-widest">
                      <th className="p-4 w-1/4">ID Login / Username</th>
                      <th className="p-4 w-1/4">Nama Kasir</th>
                      <th className="p-4 w-1/4">Kata Sandi (Password)</th>
                      <th className="p-4 w-12 text-center">Status</th>
                      <th className="p-4 w-32 text-center">Aksi Manajerial</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y-2 divide-slate-100 text-xs text-slate-955">
                    {cashiers.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-4">
                          <span className="font-mono font-black text-[10px] bg-slate-900 text-white px-2 py-1.5 rounded-md border border-slate-950 shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] text-center">
                            {c.id}
                          </span>
                        </td>
                        <td className="p-4 font-black font-display text-slate-905 uppercase">
                          {c.username}
                        </td>
                        <td className="p-4 font-mono font-bold text-slate-500">
                          {c.password}
                        </td>
                        <td className="p-4 text-center">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-emerald-100 text-emerald-950 border border-emerald-400 rounded text-[9px] font-black uppercase tracking-wider">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 animate-pulse"></span>
                            Aktif
                          </span>
                        </td>
                        <td className="p-4">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => {
                                setCashierName(c.username);
                                setCashierPassword(c.password);
                                setCashierError("");
                                setShowEditCashierModal(c);
                              }}
                              className="p-1.5 bg-amber-400 hover:bg-amber-500 text-slate-955 border-2 border-slate-950 rounded-lg transition shadow-[1.5px_1.5px_0px_0px_rgba(15,23,42,1)] cursor-pointer"
                              title="Edit Password & Info"
                            >
                              <Edit3 className="w-3.5 h-3.5 stroke-[2.5]" />
                            </button>
                            <button
                              onClick={() => handleDeleteCashier(c.id, c.username)}
                              className="p-1.5 bg-rose-500 hover:bg-rose-600 text-white border-2 border-slate-955 rounded-lg transition shadow-[1.5px_1.5px_0px_0px_rgba(15,23,42,1)] cursor-pointer"
                              title="Pecat Karyawan"
                            >
                              <Trash className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {cashiers.length === 0 && (
                      <tr>
                        <td colSpan={5} className="p-12 text-center text-slate-400 font-extrabold uppercase animate-pulse">
                          Belum ada karyawan kasir terdaftar.
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Otorisasi Owner & Hak Akses Managerial Card */}
            <div className="bg-white rounded-xl border-2 border-slate-900 shadow-[6px_6px_0px_0px_rgba(15,23,42,1)] overflow-hidden">
              <div className="bg-slate-900 p-5 text-white flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b-2 border-slate-955">
                <div>
                  <h3 className="text-sm font-display font-black uppercase tracking-tight text-white flex items-center gap-2">
                    🔑 Otorisasi Akun Owner (Hak Akses Manajerial)
                  </h3>
                  <p className="text-[11px] text-indigo-200 mt-0.5 font-semibold">
                    Tambah login owner baru, kelola password, atau hapus pemilik sekunder di bawah ini.
                  </p>
                </div>
                <button
                  id="add-owner-btn"
                  onClick={() => {
                    setOwnerId("");
                    setOwnerName("");
                    setOwnerPassword("");
                    setOwnerError("");
                    setShowAddOwnerModal(true);
                  }}
                  className="bg-indigo-600 hover:bg-indigo-700 text-white text-[10px] font-mono font-black py-2 px-3 border-2 border-slate-955 rounded-lg shadow-[2px_2px_0px_0px_white] hover:scale-[1.02] transition-all flex items-center gap-1.5 cursor-pointer uppercase tracking-wider"
                >
                  <Plus className="w-3.5 h-3.5 stroke-[3]" />
                  Tambah Owner Baru
                </button>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse">
                  <thead>
                    <tr className="bg-slate-100 border-b-2 border-slate-200 text-[10px] font-mono font-black text-slate-700 uppercase tracking-widest">
                      <th className="p-4 w-1/4">ID Login / Username</th>
                      <th className="p-4 w-1/4">Nama Lengkap Owner</th>
                      <th className="p-4 w-1/4">Kata Sandi (Password)</th>
                      <th className="p-4 w-12 text-center">Akses</th>
                      <th className="p-4 w-32 text-center">Aksi Manajerial</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y-2 divide-slate-100 text-xs text-slate-955">
                    {owners.map((o) => (
                      <tr key={o.id} className="hover:bg-slate-50 transition-colors">
                        <td className="p-4">
                          <span className="font-mono font-black text-[10px] bg-slate-900 text-white px-2 py-1.5 rounded-md border border-slate-950 shadow-[1px_1px_0px_0px_rgba(0,0,0,1)] text-center">
                            {o.id}
                          </span>
                        </td>
                        <td className="p-4 font-black font-display text-slate-905 uppercase">
                          {o.username}
                        </td>
                        <td className="p-4 font-mono font-bold text-slate-500">
                          {o.password}
                        </td>
                        <td className="p-4 text-center">
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 bg-indigo-100 text-indigo-950 border border-indigo-400 rounded text-[9px] font-black uppercase tracking-wider">
                            👑 Full Owner
                          </span>
                        </td>
                        <td className="p-4">
                          <div className="flex items-center justify-center gap-2">
                            <button
                              onClick={() => {
                                setOwnerName(o.username);
                                setOwnerPassword(o.password);
                                setOwnerError("");
                                setShowEditOwnerModal(o);
                              }}
                              className="p-1.5 bg-amber-400 hover:bg-amber-500 text-slate-955 border-2 border-slate-955 rounded-lg transition shadow-[1.5px_1.5px_0px_0px_rgba(15,23,42,1)] cursor-pointer"
                              title="Edit Password & Info"
                            >
                              <Edit3 className="w-3.5 h-3.5 stroke-[2.5]" />
                            </button>
                            <button
                              onClick={() => handleDeleteOwner(o.id, o.username)}
                              className="p-1.5 bg-rose-500 hover:bg-rose-600 text-white border-2 border-slate-955 rounded-lg transition shadow-[1.5px_1.5px_0px_0px_rgba(15,23,42,1)] cursor-pointer"
                              title="Sikat/Hapus Owner"
                            >
                              <Trash className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                    {owners.length === 0 && (
                      <tr>
                        <td colSpan={5} className="p-12 text-center text-slate-400 font-extrabold uppercase animate-pulse">
                          Belum ada owner terdaftar (Silakan refresh atau gunakan fallback owner/owner12).
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Tab 3: Detailed Receipt History Logs */}
        {activeTab === "laporan" && (
          <div className="space-y-6">
            <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-900 text-white rounded-xl p-5 border-2 border-slate-900 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)]">
              <div>
                <h2 className="text-lg font-display font-black uppercase tracking-tight text-white flex items-center gap-2">
                  📈 Log Transaksi Penjualan Masuk
                </h2>
                <p className="text-xs text-indigo-200 mt-1 font-semibold">
                  Investigasi checkout terperinci yang diproses secara real-time.
                </p>
              </div>

              <div className="flex flex-col sm:flex-row gap-2.5 self-stretch sm:self-auto w-full sm:w-auto">
                <button
                  onClick={handleDownloadSalesPDF}
                  className="bg-emerald-500 hover:bg-emerald-600 text-slate-950 text-xs font-black py-2.5 px-4 rounded-lg shadow-[2px_2px_0px_0px_white] hover:scale-[1.02] border-2 border-slate-950 transition-all flex items-center gap-1.5 justify-center cursor-pointer uppercase tracking-wider font-display"
                >
                  <Download className="w-4 h-4 stroke-[3]" />
                  Unduh Laporan PDF
                </button>

                <button
                  id="reset-logs-btn"
                  onClick={handleResetTransactions}
                  className="bg-rose-500 hover:bg-rose-600 text-white text-xs font-black py-2.5 px-4 rounded-lg shadow-[2px_2px_0px_0px_white] hover:scale-[1.02] border-2 border-slate-950 transition-all flex items-center gap-1.5 justify-center cursor-pointer uppercase tracking-wider"
                >
                  <RefreshCcw className="w-4 h-4 stroke-[3]" />
                  Reset Log Transaksi
                </button>
              </div>
            </div>

            <div className="space-y-6">
              {filteredOrders.map((ord) => (
                <div
                  key={ord.id}
                  className="bg-white rounded-xl border-2 border-slate-900 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] overflow-hidden divide-y-2 divide-slate-200"
                >
                  {/* Ledger Header line */}
                  <div className="bg-slate-100 px-5 py-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2.5 text-xs font-bold text-slate-800">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-black text-white bg-slate-900 px-2 py-0.5 rounded border border-slate-950 text-[11px]">
                        ID: {ord.id}
                      </span>
                      <span className="text-slate-400 font-extrabold">•</span>
                      <span className="text-slate-700 font-mono font-black">
                        {new Date(ord.tanggal).toLocaleString("id-ID")}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-[10px] font-black uppercase py-0.5 px-2 bg-slate-200 border border-slate-350 rounded text-slate-800">
                        Kasir: {ord.kasirnya}
                      </span>
                      <span className="text-[10px] font-black uppercase py-0.5 px-2.5 bg-emerald-400 border-2 border-slate-900 text-slate-950 rounded-lg shadow-[1.5px_1.5px_0px_0px_rgba(0,0,0,1)] font-mono">
                        {ord.metodePembayaran}
                      </span>
                    </div>
                  </div>

                  {/* Ledger Detail Body content */}
                  <div className="p-5 grid grid-cols-1 md:grid-cols-12 gap-5 text-xs items-center">
                    {/* Items lines list */}
                    <div className="md:col-span-8 space-y-2">
                      {ord.items.map((it) => (
                        <div key={it.kode} className="flex items-center justify-between font-mono p-2 bg-slate-50 border border-slate-200 rounded">
                          <span className="text-slate-900 font-black">
                            • {it.nama} <b className="text-indigo-600">({it.quantity} Cup)</b>
                          </span>
                          <span className="text-slate-500 font-extrabold">
                            {it.quantity} x {formatRupiah(it.hargaJualSnapshot)}
                          </span>
                        </div>
                      ))}
                    </div>

                    {/* Numeric Ledger calculation result side */}
                    <div className="md:col-span-4 bg-slate-50 p-4 rounded-lg border-2 border-slate-900 space-y-2 text-right shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]">
                      <div className="flex justify-between md:block">
                        <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-bold">Total Omzet</span>
                        <span className="font-mono font-black text-slate-950 text-base md:block">
                          {formatRupiah(ord.totalHarga)}
                        </span>
                      </div>
                      <div className="flex justify-between md:block pt-2 border-t-2 border-dashed border-slate-300">
                        <span className="text-[10px] text-slate-500 uppercase tracking-wider block font-bold">Profit</span>
                        <span className="font-mono font-black text-emerald-700 text-base md:block">
                          +{formatRupiah(ord.totalLaba)}
                        </span>
                      </div>
                    </div>
                  </div>
                </div>
              ))}

              {filteredOrders.length === 0 && (
                <div className="py-16 text-center bg-white rounded-xl border-2 border-slate-900 p-6 text-slate-400 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)]">
                  <ClipboardList className="w-12 h-12 text-slate-300 mx-auto mb-3 stroke-[2]" />
                  <p className="font-black text-sm uppercase tracking-wider text-slate-700">Belum Ada Catatan Transaksi Penjualan</p>
                  <p className="text-xs text-slate-400 mt-1 font-semibold leading-relaxed">
                    {selectedCashier === "Semua" 
                      ? "Catatan transaksi harian akan muncul seketika setelah Kasir memproses checkout."
                      : `Petugas "${selectedCashier}" belum mencatat transaksi checkout apa pun hari ini.`}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* CREATE MENU MODAL (3.1) */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white w-full max-w-lg rounded-xl border-4 border-slate-900 p-6 shadow-[8px_8px_0px_0px_rgba(15,23,42,1)] space-y-5"
            >
              <div className="flex justify-between items-center pb-3 border-b-2 border-slate-900">
                <h3 className="font-display font-black text-lg text-slate-900 flex items-center gap-2 uppercase tracking-wide">
                  <Plus className="w-5 h-5 text-indigo-600 stroke-[3]" />
                  Tambah Menu Minuman Baru
                </h3>
                <button
                  onClick={() => setShowAddModal(false)}
                  className="text-slate-500 hover:text-slate-900 font-black text-base cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleAddProduct} className="space-y-4">
                {formError && (
                  <div className="p-3 bg-rose-100 border-2 border-rose-400 text-rose-900 rounded-lg text-xs font-black uppercase tracking-wider animate-pulse">
                    {formError}
                  </div>
                )}

                <div className="grid grid-cols-3 gap-4">
                  <div className="col-span-1">
                    <label className="block text-[10px] font-black text-slate-900 uppercase tracking-widest mb-1.5 font-mono">
                      Kode Menu *
                    </label>
                    <input
                      id="product-code-input"
                      type="text"
                      required
                      placeholder="Misal: KV"
                      value={kode}
                      onChange={(e) => setKode(e.target.value.toUpperCase())}
                      className="w-full bg-slate-50 px-3.5 py-2 border-2 border-slate-900 rounded-lg text-xs font-mono font-black focus:outline-none focus:bg-white focus:shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]"
                      maxLength={3}
                    />
                  </div>

                  <div className="col-span-2">
                    <label className="block text-[10px] font-black text-slate-900 uppercase tracking-widest mb-1.5 font-mono">
                      Nama Menu Minuman *
                    </label>
                    <input
                      id="product-name-input"
                      type="text"
                      required
                      placeholder="Kopi Vanila"
                      value={nama}
                      onChange={(e) => setNama(e.target.value)}
                      className="w-full bg-slate-50 px-3.5 py-2 border-2 border-slate-900 rounded-lg text-xs font-black uppercase tracking-wide focus:outline-none focus:bg-white focus:shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-900 uppercase tracking-widest mb-1.5 font-mono">
                      Harga Jual (Rp) *
                    </label>
                    <input
                      id="product-price-input"
                      type="number"
                      required
                      placeholder="14000"
                      value={hargaJual}
                      onChange={(e) => setHargaJual(e.target.value)}
                      className="w-full bg-slate-50 px-3.5 py-2 border-2 border-slate-900 rounded-lg text-xs font-mono font-black focus:outline-none focus:bg-white focus:shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]"
                      min={0}
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-900 uppercase tracking-widest mb-1.5 font-mono">
                      Harga Modal (HPP) *
                    </label>
                    <input
                      id="product-cost-input"
                      type="number"
                      required
                      placeholder="10000"
                      value={hpp}
                      onChange={(e) => setHpp(e.target.value)}
                      className="w-full bg-slate-50 px-3.5 py-2 border-2 border-slate-900 rounded-lg text-xs font-mono font-black focus:outline-none focus:bg-white focus:shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]"
                      min={0}
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-900 uppercase tracking-widest mb-1.5 font-mono">
                      Stok Cup Awal *
                    </label>
                    <input
                      id="product-stock-input"
                      type="number"
                      required
                      placeholder="50"
                      value={stokAwal}
                      onChange={(e) => setStokAwal(e.target.value)}
                      className="w-full bg-slate-50 px-3.5 py-2 border-2 border-slate-900 rounded-lg text-xs font-mono font-black focus:outline-none focus:bg-white focus:shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]"
                      min={0}
                    />
                  </div>
                </div>

                <div className="pt-4 border-t-2 border-slate-900 flex justify-end gap-3 font-display">
                  <button
                    type="button"
                    onClick={() => setShowAddModal(false)}
                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border-2 border-slate-900 rounded-lg text-xs font-black uppercase tracking-wider shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    id="save-new-menu-btn"
                    type="submit"
                    className="px-4 py-2.5 bg-emerald-400 hover:bg-emerald-500 text-slate-950 border-2 border-slate-900 rounded-lg text-xs font-black uppercase tracking-wider shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] cursor-pointer text-center"
                  >
                    Simpan Menu Baru
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* EDIT MENU FINANCIALS MODAL (3.3) */}
      <AnimatePresence>
        {showEditModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white w-full max-w-lg rounded-xl border-4 border-slate-900 p-6 shadow-[8px_8px_0px_0px_rgba(15,23,42,1)] space-y-5"
            >
              <div className="flex justify-between items-center pb-3 border-b-2 border-slate-900">
                <h3 className="font-display font-black text-lg text-slate-900 flex items-center gap-2 uppercase tracking-wide">
                  <Edit3 className="w-5 h-5 text-indigo-600 stroke-[2.5]" />
                  Edit Menu — {showEditModal.kode}
                </h3>
                <button
                  onClick={() => setShowEditModal(null)}
                  className="text-slate-500 hover:text-slate-900 font-black text-base cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleEditProduct} className="space-y-4">
                {formError && (
                  <div className="p-3 bg-rose-100 border-2 border-rose-400 text-rose-900 rounded-lg text-xs font-black uppercase tracking-wider animate-pulse">
                    {formError}
                  </div>
                )}

                <div>
                  <label className="block text-[10px] font-black text-slate-900 uppercase tracking-widest mb-1.5 font-mono">
                    Nama Menu Minuman
                  </label>
                  <input
                    id="edit-name-input"
                    type="text"
                    required
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    className="w-full bg-slate-50 px-3.5 py-2 border-2 border-slate-900 rounded-lg text-xs font-black uppercase tracking-wide focus:outline-none focus:bg-white focus:shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-[10px] font-black text-slate-900 uppercase tracking-widest mb-1.5 font-mono">
                      Harga Jual (Rp) *
                    </label>
                    <input
                      id="edit-price-input"
                      type="number"
                      required
                      value={hargaJual}
                      onChange={(e) => setHargaJual(e.target.value)}
                      className="w-full bg-slate-50 px-3.5 py-2 border-2 border-slate-900 rounded-lg text-xs font-mono font-black focus:outline-none focus:bg-white focus:shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]"
                      min={0}
                    />
                  </div>

                  <div>
                    <label className="block text-[10px] font-black text-slate-900 uppercase tracking-widest mb-1.5 font-mono">
                      Harga Modal / HPP (Rp) *
                    </label>
                    <input
                      id="edit-cost-input"
                      type="number"
                      required
                      value={hpp}
                      onChange={(e) => setHpp(e.target.value)}
                      className="w-full bg-slate-50 px-3.5 py-2 border-2 border-slate-900 rounded-lg text-xs font-mono font-black focus:outline-none focus:bg-white focus:shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]"
                      min={0}
                    />
                  </div>
                </div>

                <div className="pt-4 border-t-2 border-slate-900 flex justify-end gap-3 font-display">
                  <button
                    type="button"
                    onClick={() => setShowEditModal(null)}
                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border-2 border-slate-900 rounded-lg text-xs font-black uppercase tracking-wider shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    id="save-edit-btn"
                    type="submit"
                    className="px-4 py-2.5 bg-emerald-400 hover:bg-emerald-500 text-slate-950 border-2 border-slate-900 rounded-lg text-xs font-black uppercase tracking-wider shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] cursor-pointer text-center"
                  >
                    Simpan Perubahan
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* PARTIAL RESTOCK MODAL (3.3 - Atur Sisa Stok Cup Mandiri Per Menu) */}
      <AnimatePresence>
        {showRestockModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white w-full max-w-sm rounded-xl border-4 border-slate-900 p-6 shadow-[8px_8px_0px_0px_rgba(15,23,42,1)] space-y-4 text-center"
            >
              <div className="flex justify-between items-center pb-3 border-b-2 border-slate-900">
                <h3 className="font-display font-black text-sm text-slate-900 flex items-center gap-1.5 uppercase tracking-wide">
                  <RefreshCcw className="w-4 h-4 text-indigo-600 stroke-[3]" />
                  Kelola Persediaan Cup
                </h3>
                <button
                  onClick={() => setShowRestockModal(null)}
                  className="text-slate-500 hover:text-slate-900 font-extrabold cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div>
                <p className="text-xs text-slate-500 font-semibold leading-relaxed">
                  Mengatur kuantitas stok atau menghabiskan persediaan menu <b className="text-slate-900 font-black uppercase">{showRestockModal.nama} ({showRestockModal.kode})</b>
                </p>
                <div className="my-2.5 p-3.5 bg-slate-50 border-2 border-slate-900 rounded-lg text-xs font-bold flex justify-between items-center font-mono">
                  <span>Stok saat ini: </span>
                  <span className="bg-slate-900 text-white px-2 py-0.5 rounded font-black border border-slate-950 text-xs">
                    {showRestockModal.stok === 0 ? "HABIS (0 Cup)" : `${showRestockModal.stok} Cup`}
                  </span>
                </div>
              </div>

              <form onSubmit={handleRestock} className="space-y-4">
                <div>
                  <label className="block text-[10px] font-black text-slate-900 uppercase tracking-widest mb-1.5 font-mono text-left">
                    Atur Sisa Stok Cup Baru *
                  </label>
                  <input
                    id="restock-amount-input"
                    type="number"
                    required
                    placeholder="Ubah stok, misal: 0 atau 100"
                    value={restockAmount}
                    onChange={(e) => setRestockAmount(e.target.value)}
                    className="w-full bg-slate-50 px-3 py-2.5 border-2 border-slate-900 rounded-lg text-center font-mono font-black text-sm focus:outline-none focus:bg-white focus:shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]"
                    min={0}
                  />
                </div>

                {/* Quick Presets for Atur Sisa Stok */}
                <div className="grid grid-cols-2 gap-2 text-xs font-black">
                  <button
                    type="button"
                    onClick={() => setRestockAmount("0")}
                    className="p-2 border-2 border-rose-900 bg-rose-50 hover:bg-rose-100 text-rose-700 rounded-lg cursor-pointer uppercase tracking-wider text-[10px] font-black"
                  >
                    Set Habis (0)
                  </button>
                  <button
                    type="button"
                    onClick={() => setRestockAmount("10")}
                    className="p-2 border-2 border-slate-900 hover:bg-slate-50 rounded-lg cursor-pointer text-slate-900 uppercase tracking-wider text-[10px]"
                  >
                    Set 10 Cup
                  </button>
                  <button
                    type="button"
                    onClick={() => setRestockAmount("50")}
                    className="p-2 border-2 border-slate-900 hover:bg-slate-50 rounded-lg cursor-pointer text-slate-900 uppercase tracking-wider text-[10px]"
                  >
                    Set 50 Cup
                  </button>
                  <button
                    type="button"
                    onClick={() => setRestockAmount("100")}
                    className="p-2 border-2 border-slate-900 hover:bg-slate-50 rounded-lg cursor-pointer text-slate-900 uppercase tracking-wider text-[10px]"
                  >
                    Set 100 Cup
                  </button>
                </div>

                {restockAmount !== "" && parseInt(restockAmount) >= 0 && (
                  <div className="p-2.5 bg-emerald-50 border-2 border-emerald-300 text-emerald-950 rounded-lg text-[10px] font-mono font-bold leading-normal text-left">
                    <span>Atur total sisa stok baru: <b className="text-slate-950 font-black">{parseInt(restockAmount)} Cup {parseInt(restockAmount) === 0 ? "(HABIS)" : ""}</b></span>
                  </div>
                )}

                <div className="pt-4 border-t-2 border-slate-900 flex justify-end gap-3 font-display">
                  <button
                    type="button"
                    onClick={() => {
                      setShowRestockModal(null);
                    }}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 border-2 border-slate-900 rounded-lg text-xs font-black uppercase tracking-wider shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    id="confirm-restock-btn"
                    type="submit"
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white border-2 border-slate-900 rounded-lg text-xs font-black uppercase tracking-wider shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] cursor-pointer text-center"
                  >
                    Simpan Stok
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* CREATE CASHIER MODAL */}
      <AnimatePresence>
        {showAddCashierModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white w-full max-w-sm rounded-xl border-4 border-slate-900 p-6 shadow-[8px_8px_0px_0px_rgba(15,23,42,1)] space-y-4"
            >
              <div className="flex justify-between items-center pb-3 border-b-2 border-slate-900">
                <h3 className="font-display font-black text-sm text-slate-900 flex items-center gap-2 uppercase tracking-wide">
                  <User className="w-5 h-5 text-indigo-600 stroke-[3]" />
                  Tambah Karyawan Kasir Baru
                </h3>
                <button
                  onClick={() => setShowAddCashierModal(false)}
                  className="text-slate-500 hover:text-slate-900 font-extrabold cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleAddCashier} className="space-y-4">
                {cashierError && (
                  <div className="p-3 bg-rose-100 border-2 border-rose-400 text-rose-900 rounded-lg text-xs font-black uppercase tracking-wider animate-pulse">
                    {cashierError}
                  </div>
                )}

                <div>
                  <label className="block text-[10px] font-black text-slate-900 uppercase tracking-widest mb-1.5 font-mono font-bold leading-normal">
                    ID Login Kasir *
                  </label>
                  <input
                    id="add-cashier-id-input"
                    type="text"
                    required
                    placeholder="Contoh: kasir3 (tanpa spasi)"
                    value={cashierId}
                    onChange={(e) => setCashierId(e.target.value.toLowerCase().replace(/\s+/g, ""))}
                    className="w-full bg-slate-50 px-3.5 py-2 border-2 border-slate-900 rounded-lg text-xs font-mono font-black focus:outline-none focus:bg-white focus:shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-slate-900 uppercase tracking-widest mb-1.5 font-mono font-bold leading-normal">
                    Nama Lengkap Kasir *
                  </label>
                  <input
                    id="add-cashier-name-input"
                    type="text"
                    required
                    placeholder="Contoh: Kasir Tiga"
                    value={cashierName}
                    onChange={(e) => setCashierName(e.target.value)}
                    className="w-full bg-slate-50 px-3.5 py-2 border-2 border-slate-900 rounded-lg text-xs font-black focus:outline-none focus:bg-white focus:shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-slate-900 uppercase tracking-widest mb-1.5 font-mono font-bold leading-normal">
                    Kata Sandi (Password) *
                  </label>
                  <input
                    id="add-cashier-password-input"
                    type="text"
                    required
                    placeholder="Password login kasir"
                    value={cashierPassword}
                    onChange={(e) => setCashierPassword(e.target.value)}
                    className="w-full bg-slate-50 px-3.5 py-2 border-2 border-slate-900 rounded-lg text-xs font-mono font-black focus:outline-none focus:bg-white focus:shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]"
                  />
                </div>

                <div className="pt-4 border-t-2 border-slate-900 flex justify-end gap-3 font-display">
                  <button
                    type="button"
                    onClick={() => setShowAddCashierModal(false)}
                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border-2 border-slate-900 rounded-lg text-xs font-black uppercase tracking-wider shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    id="confirm-add-cashier-btn"
                    type="submit"
                    className="px-4 py-2.5 bg-emerald-400 hover:bg-emerald-500 text-slate-950 border-2 border-slate-900 rounded-lg text-xs font-black uppercase tracking-wider shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] cursor-pointer text-center"
                  >
                    Daftarkan
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* EDIT CASHIER MODAL */}
      <AnimatePresence>
        {showEditCashierModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white w-full max-w-sm rounded-xl border-4 border-slate-900 p-6 shadow-[8px_8px_0px_0px_rgba(15,23,42,1)] space-y-4"
            >
              <div className="flex justify-between items-center pb-3 border-b-2 border-slate-900">
                <h3 className="font-display font-black text-sm text-slate-900 flex items-center gap-2 uppercase tracking-wide">
                  <Edit3 className="w-5 h-5 text-indigo-600 stroke-[2.5]" />
                  Ubah Kata Sandi & Username
                </h3>
                <button
                  onClick={() => setShowEditCashierModal(null)}
                  className="text-slate-500 hover:text-slate-900 font-extrabold cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div>
                <p className="text-xs text-slate-500 font-bold font-mono uppercase bg-slate-50 border border-slate-200 p-2 rounded text-center">
                  Mengedit ID Login: <b className="text-slate-950 font-black">{showEditCashierModal.id}</b>
                </p>
              </div>

              <form onSubmit={handleEditCashier} className="space-y-4">
                {cashierError && (
                  <div className="p-3 bg-rose-100 border-2 border-rose-400 text-rose-900 rounded-lg text-xs font-black uppercase tracking-wider animate-pulse">
                    {cashierError}
                  </div>
                )}

                <div>
                  <label className="block text-[10px] font-black text-slate-900 uppercase tracking-widest mb-1.5 font-mono font-bold leading-normal">
                    Nama Karyawan Kasir *
                  </label>
                  <input
                    id="edit-cashier-username-input"
                    type="text"
                    required
                    value={cashierName}
                    onChange={(e) => setCashierName(e.target.value)}
                    className="w-full bg-slate-50 px-3.5 py-2 border-2 border-slate-900 rounded-lg text-xs font-black focus:outline-none focus:bg-white focus:shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-slate-900 uppercase tracking-widest mb-1.5 font-mono font-bold leading-normal">
                    Kata Sandi Login Baru *
                  </label>
                  <input
                    id="edit-cashier-password-input"
                    type="text"
                    required
                    value={cashierPassword}
                    onChange={(e) => setCashierPassword(e.target.value)}
                    className="w-full bg-slate-50 px-3.5 py-2 border-2 border-slate-900 rounded-lg text-xs font-mono font-black focus:outline-none focus:bg-white focus:shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]"
                  />
                </div>

                <div className="pt-4 border-t-2 border-slate-900 flex justify-end gap-3 font-display">
                  <button
                    type="button"
                    onClick={() => setShowEditCashierModal(null)}
                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border-2 border-slate-900 rounded-lg text-xs font-black uppercase tracking-wider shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    id="confirm-edit-cashier-btn"
                    type="submit"
                    className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white border-2 border-slate-900 rounded-lg text-xs font-black uppercase tracking-wider shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] cursor-pointer text-center"
                  >
                    Simpan Sandi
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* CREATE OWNER MODAL */}
      <AnimatePresence>
        {showAddOwnerModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white w-full max-w-sm rounded-xl border-4 border-slate-900 p-6 shadow-[8px_8px_0px_0px_rgba(15,23,42,1)] space-y-4"
            >
              <div className="flex justify-between items-center pb-3 border-b-2 border-slate-900">
                <h3 className="font-display font-black text-sm text-slate-900 flex items-center gap-2 uppercase tracking-wide">
                  <User className="w-5 h-5 text-indigo-600 stroke-[3]" />
                  Tambah Akun Owner Baru
                </h3>
                <button
                  onClick={() => setShowAddOwnerModal(false)}
                  className="text-slate-500 hover:text-slate-900 font-extrabold cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <form onSubmit={handleAddOwner} className="space-y-4">
                {ownerError && (
                  <div className="p-3 bg-rose-100 border-2 border-rose-400 text-rose-900 rounded-lg text-xs font-black uppercase tracking-wider animate-pulse">
                    {ownerError}
                  </div>
                )}

                <div>
                  <label className="block text-[10px] font-black text-slate-900 uppercase tracking-widest mb-1.5 font-mono font-bold leading-normal">
                    ID Login Owner *
                  </label>
                  <input
                    id="add-owner-id-input"
                    type="text"
                    required
                    placeholder="Contoh: owner2 (tanpa spasi)"
                    value={ownerId}
                    onChange={(e) => setOwnerId(e.target.value.toLowerCase().replace(/\s+/g, ""))}
                    className="w-full bg-slate-50 px-3.5 py-2 border-2 border-slate-900 rounded-lg text-xs font-mono font-black focus:outline-none focus:bg-white focus:shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-slate-900 uppercase tracking-widest mb-1.5 font-mono font-bold leading-normal">
                    Nama Lengkap Owner *
                  </label>
                  <input
                    id="add-owner-name-input"
                    type="text"
                    required
                    placeholder="Contoh: Owner Kedua"
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    className="w-full bg-slate-50 px-3.5 py-2 border-2 border-slate-900 rounded-lg text-xs font-black focus:outline-none focus:bg-white focus:shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-slate-900 uppercase tracking-widest mb-1.5 font-mono font-bold leading-normal">
                    Kata Sandi (Password) *
                  </label>
                  <input
                    id="add-owner-password-input"
                    type="text"
                    required
                    placeholder="Password login owner baru"
                    value={ownerPassword}
                    onChange={(e) => setOwnerPassword(e.target.value)}
                    className="w-full bg-slate-50 px-3.5 py-2 border-2 border-slate-900 rounded-lg text-xs font-mono font-black focus:outline-none focus:bg-white focus:shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]"
                  />
                </div>

                <div className="pt-4 border-t-2 border-slate-900 flex justify-end gap-3 font-display">
                  <button
                    type="button"
                    onClick={() => setShowAddOwnerModal(false)}
                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border-2 border-slate-900 rounded-lg text-xs font-black uppercase tracking-wider shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    id="confirm-add-owner-btn"
                    type="submit"
                    className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white border-2 border-slate-900 rounded-lg text-xs font-black uppercase tracking-wider shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] cursor-pointer text-center"
                  >
                    Daftarkan
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* EDIT OWNER MODAL */}
      <AnimatePresence>
        {showEditOwnerModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white w-full max-w-sm rounded-xl border-4 border-slate-900 p-6 shadow-[8px_8px_0px_0px_rgba(15,23,42,1)] space-y-4"
            >
              <div className="flex justify-between items-center pb-3 border-b-2 border-slate-900">
                <h3 className="font-display font-black text-sm text-slate-900 flex items-center gap-2 uppercase tracking-wide">
                  <Edit3 className="w-5 h-5 text-indigo-600 stroke-[2.5]" />
                  Ubah Kata Sandi & Nama Owner
                </h3>
                <button
                  onClick={() => setShowEditOwnerModal(null)}
                  className="text-slate-500 hover:text-slate-900 font-extrabold cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div>
                <p className="text-xs text-slate-500 font-bold font-mono uppercase bg-slate-50 border border-slate-200 p-2 rounded text-center">
                  Mengedit ID Login Owner: <b className="text-slate-950 font-black">{showEditOwnerModal.id}</b>
                </p>
              </div>

              <form onSubmit={handleEditOwner} className="space-y-4">
                {ownerError && (
                  <div className="p-3 bg-rose-100 border-2 border-rose-400 text-rose-900 rounded-lg text-xs font-black uppercase tracking-wider animate-pulse">
                    {ownerError}
                  </div>
                )}

                <div>
                  <label className="block text-[10px] font-black text-slate-900 uppercase tracking-widest mb-1.5 font-mono font-bold leading-normal">
                    Nama Lengkap Owner *
                  </label>
                  <input
                    id="edit-owner-username-input"
                    type="text"
                    required
                    value={ownerName}
                    onChange={(e) => setOwnerName(e.target.value)}
                    className="w-full bg-slate-50 px-3.5 py-2 border-2 border-slate-900 rounded-lg text-xs font-black focus:outline-none focus:bg-white focus:shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]"
                  />
                </div>

                <div>
                  <label className="block text-[10px] font-black text-slate-900 uppercase tracking-widest mb-1.5 font-mono font-bold leading-normal">
                    Kata Sandi Login Baru *
                  </label>
                  <input
                    id="edit-owner-password-input"
                    type="text"
                    required
                    value={ownerPassword}
                    onChange={(e) => setOwnerPassword(e.target.value)}
                    className="w-full bg-slate-50 px-3.5 py-2 border-2 border-slate-900 rounded-lg text-xs font-mono font-black focus:outline-none focus:bg-white focus:shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]"
                  />
                </div>

                <div className="pt-4 border-t-2 border-slate-900 flex justify-end gap-3 font-display">
                  <button
                    type="button"
                    onClick={() => setShowEditOwnerModal(null)}
                    className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-800 border-2 border-slate-900 rounded-lg text-xs font-black uppercase tracking-wider shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] cursor-pointer"
                  >
                    Batal
                  </button>
                  <button
                    id="confirm-edit-owner-btn"
                    type="submit"
                    className="px-4 py-2.5 bg-indigo-600 hover:bg-indigo-700 text-white border-2 border-slate-900 rounded-lg text-xs font-black uppercase tracking-wider shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] cursor-pointer text-center"
                  >
                    Simpan Sandi
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* FOOTER */}
      <footer className="py-6 bg-slate-900 text-slate-400 border-t-4 border-slate-950 text-center text-[10px] font-mono tracking-wider uppercase font-black">
        <p>© 2026 UNO COFFEE Express POS v3.0.</p>
      </footer>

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
                  {alertInfo.type === "error" ? "Peringatan Owner" : alertInfo.type === "success" ? "Operasi Sukses" : "Informasi Owner"}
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

      {/* Aesthetic Custom Confirm Modal Dialog */}
      <AnimatePresence>
        {confirmModal && (
          <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm z-[90] flex items-center justify-center p-4">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-white border-4 border-slate-950 rounded-xl max-w-md w-full p-6 shadow-[8px_8px_0px_0px_rgba(15,23,42,1)]"
            >
              <div className="flex items-center gap-3 text-rose-600 mb-4">
                <AlertTriangle className="w-8 h-8 shrink-0 stroke-[2.5]" />
                <h3 className="text-base font-display font-black uppercase text-slate-950 tracking-wide select-none">
                  {confirmModal.title}
                </h3>
              </div>
              <p className="text-xs font-bold text-slate-600 font-sans leading-relaxed mb-6">
                {confirmModal.message}
              </p>
              
              <div className="flex justify-end gap-3 font-display">
                <button
                  onClick={() => setConfirmModal(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 border-2 border-slate-950 rounded-lg text-xs font-black uppercase tracking-wider shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] hover:translate-x-[0.5px] hover:translate-y-[0.5px] cursor-pointer"
                >
                  Batal
                </button>
                <button
                  onClick={confirmModal.onConfirm}
                  className="px-4 py-2 bg-rose-500 hover:bg-rose-600 text-white border-2 border-slate-950 rounded-lg text-xs font-black uppercase tracking-wider shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] hover:translate-x-[0.5px] hover:translate-y-[0.5px] cursor-pointer"
                >
                  Ya, Lanjutkan
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
