import axios from 'axios';
import type {
  ApiResponse,
  User,
  AdminUser,
  SlotInfo,
  LockSlotResponse,
  CreateOrderResponse,
  Booking,
  DashboardStats,
  CashWalkinBooking,
  PricingRule,
  BlockedSlotInfo,
  TurfId,
  Coupon,
  CouponValidateResponse,
  PaymentStatusResponse,
} from '../types';

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL || '/api',
  headers: { 'Content-Type': 'application/json' },
});

export const isTokenExpired = (token: string): boolean => {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
    return typeof payload.exp !== 'number' || payload.exp * 1000 <= Date.now();
  } catch {
    return true;
  }
};

// Request interceptor to attach token
api.interceptors.request.use((config) => {
  const token = localStorage.getItem('vsy_token');
  if (token) {
    if (isTokenExpired(token)) {
      window.dispatchEvent(new Event('vsy-auth-expired'));
      return Promise.reject(new Error('Session expired'));
    }
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Response interceptor to handle auth errors
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && localStorage.getItem('vsy_token')) {
      window.dispatchEvent(new Event('vsy-auth-expired'));
    }
    return Promise.reject(error);
  }
);

// ===== AUTH =====
export const loginWithPhone = async (phone: string, name?: string) => {
  const res = await api.post<ApiResponse<{ token: string; user: User }>>('/auth/login', { phone, name });
  return res.data;
};

export const adminLogin = async (email: string, password: string) => {
  const res = await api.post<ApiResponse<{ token: string; admin: AdminUser }>>('/auth/admin/login', { email, password });
  return res.data;
};

export const getProfile = async () => {
  const res = await api.get<ApiResponse<User>>('/auth/profile');
  return res.data;
};

export const updateProfile = async (name: string) => {
  const res = await api.put<ApiResponse<User>>('/auth/profile', { name });
  return res.data;
};

// ===== SLOTS =====
export const getSlots = async (turfId: TurfId, date: string) => {
  const res = await api.get<ApiResponse<{ turfId: string; date: string; slots: SlotInfo[] }>>(
    `/slots/${turfId}/${date}`
  );
  return res.data;
};

export const lockSlot = async (turfId: TurfId, date: string, startHour: number) => {
  const res = await api.post<ApiResponse<LockSlotResponse>>('/slots/lock', { turfId, date, startHour });
  return res.data;
};

export const unlockSlot = async (turfId: TurfId, date: string, startHour: number) => {
  const res = await api.post<ApiResponse>('/slots/unlock', { turfId, date, startHour });
  return res.data;
};

export const getSlotPrice = async (date: string, hour: number) => {
  const res = await api.get<ApiResponse<{ price: number }>>(`/slots/price/${date}/${hour}`);
  return res.data;
};

export const getPublicPricing = async () => {
  const res = await api.get<ApiResponse<PricingRule[]>>('/slots/pricing');
  return res.data;
};

// ===== BOOKINGS =====
export const createBooking = async (turfId: TurfId, slots: { date: string; hour: number }[], paymentType: 'full' | 'advance' = 'full', ballType: string = 'light_tennis', couponCode?: string) => {
  const res = await api.post<ApiResponse<CreateOrderResponse>>('/bookings/create', { 
    turfId, 
    slots,
    paymentType,
    ballType,
    couponCode,
  });
  return res.data;
};

export const verifyPayment = async (
  razorpayOrderId: string,
  razorpayPaymentId: string,
  razorpaySignature: string
) => {
  const res = await api.post<ApiResponse<Booking>>('/bookings/verify-payment', {
    razorpayOrderId,
    razorpayPaymentId,
    razorpaySignature,
  });
  return res.data;
};

export const getPaymentStatus = async (razorpayOrderId: string) => {
  const res = await api.get<ApiResponse<PaymentStatusResponse>>(`/bookings/payment-status/${razorpayOrderId}`);
  return res.data;
};

export const getUserBookings = async () => {
  const res = await api.get<ApiResponse<Booking[]>>('/bookings/my-bookings');
  return res.data;
};

export const cancelBooking = async (bookingId: string) => {
  const res = await api.put<ApiResponse>(`/bookings/cancel/${bookingId}`);
  return res.data;
};

// ===== ADMIN =====
export const getAdminStats = async (params?: { month?: string; year?: string; date?: string; showAll?: boolean }) => {
  const res = await api.get<ApiResponse<DashboardStats>>('/admin/stats', { params });
  return res.data;
};

export const getCashWalkinBookings = async (params?: { month?: string; year?: string; date?: string; showAll?: boolean }) => {
  const res = await api.get<ApiResponse<CashWalkinBooking[]>>('/admin/cash-bookings', { params });
  return res.data;
};

export const getAdminBookings = async (params?: {
  date?: string;
  turfId?: string;
  status?: string;
  search?: string;
  page?: number;
  limit?: number;
  createdByMe?: string;
}) => {
  const res = await api.get<
    ApiResponse<{
      bookings: Booking[];
      pagination: { page: number; limit: number; total: number; pages: number };
      workerMonthStats?: { count: number; totalAmount: number; totalPaid: number };
    }>
  >('/admin/bookings', { params });
  return res.data;
};

export const adminCancelBooking = async (bookingId: string) => {
  const res = await api.put<ApiResponse>(`/admin/bookings/cancel/${bookingId}`);
  return res.data;
};

export const adminCollectPayment = async (bookingId: string) => {
  const res = await api.put<ApiResponse>(`/admin/bookings/collect-payment/${bookingId}`);
  return res.data;
};

export const blockSlotAdmin = async (
  turfId: TurfId, 
  date: string, 
  startHours: number[], 
  reason?: string,
  phoneNumber?: string,
  customerName?: string,
  ballType?: string,
  paymentType?: 'full' | 'advance',
  customPaidAmount?: number
) => {
  const res = await api.post<ApiResponse>('/admin/slots/block', { 
    turfId, 
    date, 
    startHours, 
    reason,
    phoneNumber,
    customerName,
    ballType,
    paymentType,
    customPaidAmount,
  });
  return res.data;
};

export const unblockSlotAdmin = async (turfId: TurfId, date: string, startHour: number) => {
  const res = await api.post<ApiResponse>('/admin/slots/unblock', { turfId, date, startHour });
  return res.data;
};

export const getBlockedSlots = async (date?: string, turfId?: string) => {
  const res = await api.get<ApiResponse<BlockedSlotInfo[]>>('/admin/slots/blocked', {
    params: { date, turfId },
  });
  return res.data;
};

export const getPricingRules = async () => {
  const res = await api.get<ApiResponse<PricingRule[]>>('/admin/pricing');
  return res.data;
};

export const updatePricingRule = async (ruleId: string, price: number, isActive: boolean) => {
  const res = await api.put<ApiResponse<PricingRule>>(`/admin/pricing/${ruleId}`, { price, isActive });
  return res.data;
};

export const migrateWalkIns = async () => {
  const res = await api.post<ApiResponse>('/admin/migrate-walkins');
  return res.data;
};

// ===== COUPONS (Admin) =====
export const getAllCoupons = async () => {
  const res = await api.get<ApiResponse<Coupon[]>>('/admin/coupons');
  return res.data;
};

export const createCoupon = async (data: {
  code: string;
  discountType: 'percentage' | 'flat';
  discountValue: number;
  applicableTo: 'full' | 'both';
  minBookingAmount?: number;
  maxUses?: number;
  expiresAt?: string;
  isActive?: boolean;
}) => {
  const res = await api.post<ApiResponse<Coupon>>('/admin/coupons', data);
  return res.data;
};

export const updateCoupon = async (id: string, data: Partial<{
  code: string;
  discountType: 'percentage' | 'flat';
  discountValue: number;
  applicableTo: 'full' | 'both';
  minBookingAmount: number;
  maxUses: number;
  expiresAt: string;
  isActive: boolean;
}>) => {
  const res = await api.put<ApiResponse<Coupon>>(`/admin/coupons/${id}`, data);
  return res.data;
};

export const deleteCoupon = async (id: string) => {
  const res = await api.delete<ApiResponse>(`/admin/coupons/${id}`);
  return res.data;
};

// ===== COUPONS (User) =====
export const validateCoupon = async (code: string, totalAmount: number, paymentType: 'full' | 'advance') => {
  const res = await api.post<ApiResponse<CouponValidateResponse>>('/bookings/validate-coupon', {
    code,
    totalAmount,
    paymentType,
  });
  return res.data;
};

export const getCouponAvailability = async () => {
  const res = await api.get<ApiResponse<{ available: boolean }>>('/bookings/coupon-availability');
  return res.data;
};
