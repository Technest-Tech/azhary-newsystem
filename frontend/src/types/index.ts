// ===================================================================
// AZHARY ACADEMY — TypeScript Types
// All entity interfaces matching the database schema
// ===================================================================

// ===== Base Types =====
export interface Timestamps {
  created_at: string;
  updated_at: string;
}

export interface SoftDeletable {
  deleted_at: string | null;
  deleted_by_type: string | null;
  deleted_by_id: number | null;
}

/**
 * Shape returned by Laravel's default LengthAwarePaginator. Pagination fields
 * sit at the root, not under `meta`/`links` objects.
 */
export interface PaginatedResponse<T> {
  data: T[];
  current_page: number;
  from: number | null;
  to: number | null;
  per_page: number;
  last_page: number;
  total: number;
  first_page_url: string | null;
  last_page_url: string | null;
  next_page_url: string | null;
  prev_page_url: string | null;
  path: string;
}

export interface ApiResponse<T> {
  data: T;
  message?: string;
}

export interface ApiError {
  message: string;
  errors?: Record<string, string[]>;
}

// ===== Auth =====
export interface LoginCredentials {
  email: string;
  password: string;
}

export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: 'admin' | 'teacher';
}

// ===== Admin =====
export interface Admin extends Timestamps {
  id: number;
  name: string;
  email: string;
}

// ===== Teacher =====
export interface Teacher extends Timestamps, SoftDeletable {
  id: number;
  name: string;
  email: string;
  phone: string;
  date_of_birth: string;
  photo: string | null;
  currency: string;
  hourly_rate: number;
}

export interface TeacherFormData {
  name: string;
  email: string;
  phone_number?: string;
  specialization?: string;
  hourly_rate?: number;
  status: string;
  join_date?: string;
  remarks?: string;
}

// ===== Student =====
export type ActivityStatus = 'Active' | 'Inactive' | 'Suspended' | 'Archived';

export interface StudentStats {
  total: number;
  active: number;
  inactive: number;
  suspended: number;
  archived: number;
}

export interface Student extends Timestamps, SoftDeletable {
  id: number;
  name: string;
  email: string;
  phone: string;
  date_of_birth: string;
  photo: string | null;
  color: string | null;
  section: string;
  package_number: number;
  hour_rate: number;
  package_rate: number;
  payment_status_id: number | null;
  teacher_id: number | null;
  teacher_rate: number | null;
  subject_id: number | null;
  // Relations
  teacher?: Teacher;
  payment_status?: PaymentStatus;
  subject?: Subject;
  // Computed by backend
  activity_status?: ActivityStatus;
  courses_taken?: number;
  remaining_lessons?: number;
  last_present_date?: string | null;
}

export interface StudentFormData {
  name: string;
  email: string;
  status: string;
  package?: string;
  start_date?: string;
  student_number?: string;
  teacher_id?: number;
  phone_number?: string;
  remarks?: string;
}

// ===== Course =====
export type CourseStatus = 'Present' | 'Absent' | 'Late' | 'Free';
export type AdminStatus = 'approved' | 'pending' | 'rejected';

export interface Course extends Timestamps, SoftDeletable {
  id: number;
  teacher_id: number;
  student_id: number;
  payment_cycle_id: number | null;
  student_name: string;
  n_value: number | null;
  n_value_minutes: number;
  is_manual_n_value: boolean;
  class_time: string | null;
  course_type: string;
  name: string;
  total_hours: number;
  income: number;
  course_date: string;
  duration_hours: number;
  duration_minutes: number;
  duration_total_minutes: number;
  status: CourseStatus;
  admin_status: AdminStatus;
  homework: string | null;
  evaluation_id: number | null;
  content: string | null;
  notes: string | null;
  souvenir_image: string | null;
  is_recurring: boolean;
  recurring_course_id: number | null;
  // Relations
  teacher?: Teacher;
  student?: Student;
  evaluation?: Evaluation;
  payment_cycle?: PaymentCycle;
}

// ===== Payment Cycle =====
export type PaymentCycleStatus =
  | 'active'
  | 'awaiting_payment'
  | 'partial'
  | 'overdue'
  | 'paid'
  | 'cancelled';

export interface PaymentCycle extends Timestamps {
  id: number;
  student_id: number;
  round_number: number;
  package_limit_hours: number;
  package_limit_minutes: number;
  package_rate_amount: number;
  status: PaymentCycleStatus;
  opened_at: string | null;
  completed_at: string | null;
  paid_at: string | null;
  cancelled_at: string | null;
  total_minutes_consumed: number;
  total_hours_consumed: number;
  total_income: number;
  amount_paid: number;
  notes: string | null;
  deleted_at: string | null;
  student?: Student;
  courses?: Course[];
  payments?: PaymentCyclePayment[];
}

export interface PaymentCyclePayment extends Timestamps {
  id: number;
  payment_cycle_id: number;
  amount: number;
  method: string | null;
  reference: string | null;
  received_at: string;
  recorded_by_admin_id: number | null;
  note: string | null;
}

// ===== Course Audit Log =====
export type AuditAction =
  | 'created'
  | 'updated'
  | 'deleted'
  | 'restored_from_trash'
  | 'approved'
  | 'rejected'
  | 'auto_approved'
  | 'reverted_approval'
  | 'split_completed'
  | 'split_overflow'
  | 'n_value_overridden'
  | 'lesson_name_overridden'
  | 'cycle_promoted'
  | 'manually_moved_cycle'
  | 'force_payment_activated'
  | 'payment_rollback'
  | 'recalculated'
  | 'cycle_terms_updated';

export interface CourseAuditLog extends Timestamps {
  id: number;
  course_id: number | null;
  payment_cycle_id: number | null;
  actor_type: string | null;
  actor_id: number | null;
  action: AuditAction;
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  reason: string | null;
}

// ===== WhatsApp Delivery =====
export interface WhatsappDelivery extends Timestamps {
  id: number;
  course_id: number | null;
  phone: string;
  provider_message_id: string | null;
  status: 'queued' | 'sent' | 'delivered' | 'failed' | 'gave_up';
  last_attempt_at: string | null;
  attempts: number;
  error: string | null;
  course?: Course;
}

// ===== Recovery Dashboard =====
export interface RecoveryDashboard {
  soft_deleted_courses: Course[];
  soft_deleted_students: Student[];
  soft_deleted_teachers: Teacher[];
  stale_awaiting_cycles: PaymentCycle[];
  failed_whatsapp_deliveries: WhatsappDelivery[];
  pending_notifications: Notification[];
}

// ===== Subject =====
export interface Subject extends Timestamps {
  id: number;
  name: string;
  description: string | null;
  is_active: boolean;
}

// ===== Evaluation =====
export interface Evaluation extends Timestamps {
  id: number;
  name: string;
  description: string | null;
  min_percentage: number | null;
  max_percentage: number | null;
  icon: string | null;
  color: string | null;
  is_active: boolean;
  sort_order: number;
}

// ===== Payment Status =====
export interface PaymentStatus extends Timestamps {
  id: number;
  name: string;
  display_name: string;
  color: string;
  is_active: boolean;
  sort_order: number;
}

// ===== Notification =====
export type NotificationType =
  | 'absence_approval'
  | 'progress_update'
  | 'auto_approval'
  | 'package_completion'
  | 'cycle_activated'
  | 'birthday';

export interface Notification extends Timestamps {
  id: number;
  type: NotificationType;
  course_id: number | null;
  student_id: number;
  teacher_id: number;
  message: string;
  metadata: Record<string, unknown> | null;
  is_read: boolean;
  is_approved: boolean | null;
  course?: Course;
  student?: Student;
  teacher?: Teacher;
}

// ===== Recurring Course =====
export type DayOfWeek = 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday' | 'Friday' | 'Saturday' | 'Sunday';
export type RecurrenceType = 'weekly' | 'weeks_count' | 'months_count' | 'endless';

export interface RecurringCourse extends Timestamps {
  id: number;
  teacher_id: number;
  student_id: number;
  student_name: string;
  course_type: string;
  class_time: string;
  day_of_week: DayOfWeek;
  duration_hours: number;
  duration_minutes: number;
  start_date: string;
  end_date: string | null;
  recurrence_type: RecurrenceType;
  recurrence_value: number | null;
  is_active: boolean;
  // Relations
  teacher?: Teacher;
  student?: Student;
  subject?: Subject;
}

// ===== Dashboard Stats =====
export interface DashboardStats {
  total_students: number;
  total_hours: number;
  monthly_revenue: number;
  total_teachers?: number;
}

export interface AnalyticsData {
  hours_by_month: { month: string; hours: number }[];
  top_teachers: { name: string; hours: number }[];
  best_days: { day: string; count: number }[];
  financial_breakdown: {
    teacher_name: string;
    income: number;
    hours: number;
    hourly_rate: number;
    teacher_rate_cost: number;
  }[];
}

// ===== Filters =====
export interface CourseFilters {
  teacher_id?: number;
  student_id?: number;
  date?: string;
  date_from?: string;
  date_to?: string;
  month_year?: string;
  status?: CourseStatus;
  search?: string;
  per_page?: number;
  page?: number;
}

export interface StudentFilters {
  search?: string;
  teacher_id?: number;
  subject_id?: number;
  status?: string;
  per_page?: number;
  page?: number;
}

// ===== Theme & Locale =====
export type Theme = 'dark' | 'light';
export type Locale = 'fr' | 'en';
