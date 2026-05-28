/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export interface Product {
  kode: string;       // Unique initials (2-3 characters)
  nama: string;       // Menu name
  hargaJual: number;  // Selling price (IDR)
  hpp: number;        // Cost price / HPP (IDR)
  stok: number;       // Current stock of cups
  deleted: boolean;   // Soft delete flag
}

export interface OrderItemSnapshot {
  kode: string;
  nama: string;
  hargaJualSnapshot: number; // Snapshot of selling price at time of sale
  hppSnapshot: number;       // Snapshot of cost/HPP at time of sale
  quantity: number;
}

export interface Order {
  id: string;               // e.g. "TX-20260526-0001"
  tanggal: string;          // ISO string or formatted date
  items: OrderItemSnapshot[];
  totalHarga: number;
  totalHpp: number;
  totalLaba: number;
  metodePembayaran: "Cash" | "QRIS" | "Campuran";
  kasirnya: string;         // Name of the cashier who facilitated it
  cashReceived?: number;    // Amount of cash paid (for cash payments)
  cashChange?: number;      // Change given (for cash payments)
}

export type UserRole = "owner" | "kasir";

export interface CashierUser {
  id: string;        // unique login id, e.g. "kasir1"
  username: string;  // display name, e.g. "Kasir 1"
  password: string;  // plain password
}

export interface OwnerUser {
  id: string;        // unique login id, e.g. "owner"
  username: string;  // display name, e.g. "Owner"
  password: string;  // plain password
}

export interface LoggedInUser {
  username: string;
  role: UserRole;
  loginId?: string; // Optional trackable actual login ID
}
