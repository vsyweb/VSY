import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import LoadingSpinner from '../components/LoadingSpinner';
import { getCashWalkinBookings } from '../services/api';
import { formatCurrency, formatDate, formatHour } from '../utils/helpers';
import type { CashWalkinBooking } from '../types';

const CashWalkinPage: React.FC = () => {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const periodKey = searchParams.toString();
  const now = new Date();
  const month = searchParams.get('month') || String(now.getMonth() + 1);
  const year = searchParams.get('year') || String(now.getFullYear());
  const date = searchParams.get('date') || '';
  const showAll = searchParams.get('showAll') === 'true';
  const [bookings, setBookings] = useState<CashWalkinBooking[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    getCashWalkinBookings({ month, year, date, showAll })
      .then((res) => {
        if (active) setBookings(res.data || []);
      })
      .catch(() => {
        if (active) setError('Could not load walk-in bookings. Please try again.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [periodKey]);

  const changePeriod = (updates: Record<string, string | null>) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, value]) => value === null ? next.delete(key) : next.set(key, value));
    setSearchParams(next);
  };

  const filtered = useMemo(() => {
    const term = search.trim().toLowerCase();
    return term ? bookings.filter((booking) =>
      [booking.customerName, booking.customerPhone, booking.creatorName, booking.orderId].some((value) => value.toLowerCase().includes(term))
    ) : bookings;
  }, [bookings, search]);

  const totals = (items: CashWalkinBooking[]) => ({
    count: items.length,
    value: items.reduce((sum, booking) => sum + booking.totalValue, 0),
    collected: items.reduce((sum, booking) => sum + booking.collected, 0),
  });
  const allTotals = totals(filtered);
  const periodLabel = showAll ? 'All time' : date ? formatDate(date) : new Date(Number(year), Number(month) - 1).toLocaleDateString('en-IN', { month: 'long', year: 'numeric' });

  return (
    <div className="min-h-screen bg-surface-950 text-white">
      <Navbar />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pt-24 pb-16 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <button onClick={() => navigate('/admin')} className="text-sm text-primary-400 hover:text-primary-300 mb-3">← Back to Admin Dashboard</button>
            <h1 className="text-3xl sm:text-4xl font-display font-black">Cash / Walk-in Bookings</h1>
            <p className="text-surface-400 mt-2">Bookings created by workers and admins · {periodLabel}</p>
          </div>
        </div>

        <div className="glass-card p-4 flex flex-wrap items-center gap-3">
          <label className="text-xs font-bold text-surface-400 uppercase">Period</label>
          <select value={month} disabled={showAll} onChange={(e) => changePeriod({ month: e.target.value, date: null })} className="bg-surface-900 border border-white/10 rounded-lg px-3 py-2 text-sm">
            {Array.from({ length: 12 }, (_, index) => <option key={index} value={String(index + 1)}>{new Date(2000, index).toLocaleDateString('en-IN', { month: 'long' })}</option>)}
          </select>
          <select value={year} disabled={showAll} onChange={(e) => changePeriod({ year: e.target.value, date: null })} className="bg-surface-900 border border-white/10 rounded-lg px-3 py-2 text-sm">
            {Array.from({ length: 7 }, (_, index) => now.getFullYear() - 5 + index).map((value) => <option key={value} value={String(value)}>{value}</option>)}
          </select>
          <input type="date" value={date} disabled={showAll} onChange={(e) => changePeriod({ date: e.target.value || null, month: e.target.value ? String(Number(e.target.value.slice(5, 7))) : month, year: e.target.value ? e.target.value.slice(0, 4) : year })} className="bg-surface-900 border border-white/10 rounded-lg px-3 py-2 text-sm" aria-label="Filter by day" />
          <button onClick={() => changePeriod({ showAll: showAll ? null : 'true' })} className={`rounded-lg border px-4 py-2 text-sm font-bold ${showAll ? 'border-primary-500 text-primary-400' : 'border-white/10 text-surface-300'}`}>{showAll ? 'Showing all time' : 'Show all time'}</button>
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search customer or staff" className="bg-surface-900 border border-white/10 rounded-lg px-3 py-2 text-sm flex-1 min-w-48" />
        </div>

        {loading ? <div className="py-16 flex justify-center"><LoadingSpinner size="lg" text="Loading bookings..." /></div> : error ? (
          <div className="glass-card p-8 text-center text-red-400">{error}</div>
        ) : (
          <>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="glass-card p-5"><p className="text-xs text-surface-400 uppercase font-bold">Bookings</p><p className="text-3xl font-black mt-2">{allTotals.count}</p></div>
              <div className="glass-card p-5"><p className="text-xs text-surface-400 uppercase font-bold">Total booking value</p><p className="text-3xl font-black mt-2 text-amber-400">{formatCurrency(allTotals.value)}</p></div>
              <div className="glass-card p-5"><p className="text-xs text-surface-400 uppercase font-bold">Cash collected</p><p className="text-3xl font-black mt-2 text-green-400">{formatCurrency(allTotals.collected)}</p></div>
            </div>

            {(['worker', 'admin'] as const).map((role) => {
              const items = filtered.filter((booking) => booking.role === role);
              const summary = totals(items);
              const staff = Array.from(new Map(items.map((booking) => [booking.creatorId, booking.creatorName])).entries()).map(([id, name]) => ({
                id, name, ...totals(items.filter((booking) => booking.creatorId === id)),
              }));
              return (
                <section key={role} className="glass-card p-4 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-end justify-between gap-3 border-b border-white/10 pb-4">
                    <div><h2 className="text-xl font-black">Bookings done by {role === 'worker' ? 'workers' : 'admins'}</h2><p className="text-sm text-surface-400">{summary.count} bookings</p></div>
                    <div className="text-right"><p className="font-black text-amber-400">Value {formatCurrency(summary.value)}</p><p className="text-sm text-green-400">Collected {formatCurrency(summary.collected)}</p></div>
                  </div>
                  {staff.length > 0 && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                      {staff.map((person) => (
                        <div key={person.id} className="rounded-xl border border-white/10 bg-white/5 p-3">
                          <p className="font-bold">{person.name}</p>
                          <p className="text-xs text-surface-400">{person.count} bookings</p>
                          <p className="text-sm text-amber-400 font-bold">Value {formatCurrency(person.value)}</p>
                          <p className="text-xs text-green-400">Collected {formatCurrency(person.collected)}</p>
                        </div>
                      ))}
                    </div>
                  )}
                  {items.length === 0 ? <p className="text-surface-500 py-6">No bookings for this period.</p> : (
                    <div className="space-y-3">
                      {items.map((booking) => {
                        const first = booking.slots[0];
                        const last = booking.slots[booking.slots.length - 1];
                        const due = Math.max(0, booking.totalValue - booking.collected);
                        return (
                          <div key={booking.orderId} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3 rounded-xl border border-white/10 bg-white/[0.03] p-4 text-sm">
                            <div><p className="text-xs text-surface-500 uppercase">Date / Arena</p><p className="font-bold">{formatDate(booking.date)} · Arena {booking.turfId === 'A' ? '1' : '2'}</p><p className="text-surface-400">{first && last ? `${formatHour(first.hour)} – ${formatHour(last.hour + 1)} · ${booking.slots.length} slots` : ''}</p></div>
                            <div><p className="text-xs text-surface-500 uppercase">Customer</p><p className="font-bold">{booking.customerName}</p><p className="text-surface-400">{booking.customerPhone}</p></div>
                            <div><p className="text-xs text-surface-500 uppercase">Booked by</p><p className="font-bold">{booking.creatorName}</p><p className="text-surface-500 break-all text-xs">{booking.orderId}</p></div>
                            <div><p className="text-xs text-surface-500 uppercase">Booking value</p><p className="font-black text-amber-400">{formatCurrency(booking.totalValue)}</p></div>
                            <div><p className="text-xs text-surface-500 uppercase">Cash collected / Due</p><p className="font-bold text-green-400">{formatCurrency(booking.collected)}</p><p className="text-surface-400">Due {formatCurrency(due)}</p></div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </section>
              );
            })}
          </>
        )}
      </main>
    </div>
  );
};

export default CashWalkinPage;
