'use client';

import React, { useEffect, useState } from 'react';
import Modal from '@/components/ui/Modal';
import Button from '@/components/ui/Button';
import SearchableSelect from '@/components/ui/SearchableSelect';
import { useStudents } from '@/hooks/useStudents';
import { useTeachers } from '@/hooks/useTeachers';
import { useSubjects, useEvaluations } from '@/hooks/useSettings';
import {
  useTeacherStudents,
  useTeacherSubjects,
  useTeacherEvaluations,
} from '@/hooks/useTeacherDashboard';
import styles from './CourseFormModal.module.css';

export type CourseFormRole = 'admin' | 'teacher';

export interface CourseFormPayload {
  student_id: number;
  teacher_id?: number;
  course_date: string;
  class_time?: string;
  duration_hours: number;
  duration_minutes: number;
  course_type?: string;
  status: 'Present' | 'Absent' | 'Late' | 'Free';
  homework?: string;
  evaluation_id?: number;
  content?: string;
  notes?: string;
  send_whatsapp?: boolean;
  souvenir_image?: File | null;
}

export interface CourseFormInitial {
  course_date?: string;
  class_time?: string;
  duration_hours?: number;
  duration_minutes?: number;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  role: CourseFormRole;
  title?: string;
  initial?: CourseFormInitial | null;
  onSubmit: (payload: CourseFormPayload) => void | Promise<void>;
  isLoading?: boolean;
}

const defaultForm = (initial?: CourseFormInitial | null): CourseFormPayload => ({
  student_id: 0,
  teacher_id: undefined,
  course_date: initial?.course_date || new Date().toISOString().slice(0, 10),
  class_time: initial?.class_time || '10:00',
  duration_hours: initial?.duration_hours ?? 1,
  duration_minutes: initial?.duration_minutes ?? 0,
  course_type: '',
  status: 'Present',
  homework: '',
  evaluation_id: undefined,
  content: '',
  notes: '',
  send_whatsapp: true,
  souvenir_image: null,
});

export default function CourseFormModal({
  isOpen,
  onClose,
  role,
  title,
  initial,
  onSubmit,
  isLoading,
}: Props) {
  const [form, setForm] = useState<CourseFormPayload>(defaultForm(initial));

  // ── Data sources scoped to role ──────────────────────────────────────
  const adminTeachersQuery = useTeachers(1, 200);
  const adminStudentsByTeacherQuery = useStudents(1, 200, true, {
    teacher_id: role === 'admin' ? form.teacher_id ?? undefined : undefined,
  });
  const adminSubjectsQuery = useSubjects();
  const adminEvaluationsQuery = useEvaluations();

  const teacherStudentsQuery = useTeacherStudents(1, 200);
  const teacherSubjectsQuery = useTeacherSubjects();
  const teacherEvaluationsQuery = useTeacherEvaluations();

  const teachers = role === 'admin' ? (adminTeachersQuery.data?.data ?? []) : [];
  const students = role === 'admin'
    ? (form.teacher_id ? adminStudentsByTeacherQuery.data?.data ?? [] : [])
    : (teacherStudentsQuery.data?.data ?? []);
  const subjects = role === 'admin'
    ? (adminSubjectsQuery.data ?? [])
    : (teacherSubjectsQuery.data ?? []);
  const evaluations = role === 'admin'
    ? (adminEvaluationsQuery.data ?? [])
    : (teacherEvaluationsQuery.data ?? []);

  const isLoadingStudents = role === 'admin'
    ? adminStudentsByTeacherQuery.isFetching
    : teacherStudentsQuery.isFetching;

  // ── Reset form whenever the modal opens or the initial prefill changes ─
  useEffect(() => {
    if (!isOpen) return;
    const next = defaultForm(initial);
    // Pre-pick the first available subject as a sensible default (matches
    // admin behavior). For teacher role we may still get empty list.
    const firstSubject = subjects[0]?.name;
    if (firstSubject) next.course_type = firstSubject;
    setForm(next);
  }, [isOpen, initial?.course_date, initial?.class_time, initial?.duration_hours, initial?.duration_minutes, subjects.length]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.student_id) return;
    if (role === 'admin' && !form.teacher_id) return;

    const payload: CourseFormPayload = { ...form };
    if (role === 'teacher') {
      delete payload.teacher_id;
      delete payload.send_whatsapp; // teacher path never sends WhatsApp from form
    }
    onSubmit(payload);
  };

  // ── Selectable student/teacher options ──────────────────────────────
  const teacherOptions = teachers.map((t: any) => ({
    value: t.id,
    label: t.name,
    hint: t.email,
  }));
  const studentOptions = students.map((s: any) => ({
    value: s.id,
    label: s.name,
    hint: s.section ? `Section ${s.section}` : undefined,
  }));

  const studentDisabled = role === 'admin'
    ? !form.teacher_id || isLoadingStudents
    : isLoadingStudents;

  const studentPlaceholder = role === 'admin'
    ? (isLoadingStudents
        ? 'Loading students…'
        : !form.teacher_id
          ? 'Pick a teacher first'
          : students.length === 0
            ? 'This teacher has no students'
            : 'Select a student')
    : (isLoadingStudents
        ? 'Loading students…'
        : students.length === 0
          ? 'No students assigned'
          : 'Select a student');

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title || 'New course session'} size="xl">
      <form onSubmit={handleSubmit}>
        <div className={styles.formTwoCol}>
          {/* ── Left column ── */}
          <div className={styles.formCol}>
            {role === 'admin' && (
              <div className={styles.formField}>
                <label><span className={styles.fieldIcon}>🎓</span> Teacher</label>
                <SearchableSelect
                  options={teacherOptions}
                  value={form.teacher_id ?? ''}
                  onChange={(v) => setForm({
                    ...form,
                    teacher_id: v === '' ? undefined : Number(v),
                    student_id: 0,
                  })}
                  placeholder="Select a teacher"
                  emptyMessage="No teachers found"
                  required
                />
              </div>
            )}

            <div className={styles.formField}>
              <label><span className={styles.fieldIcon}>👤</span> Student</label>
              <SearchableSelect
                options={studentOptions}
                value={form.student_id || ''}
                onChange={(v) => {
                  const nextId = v === '' ? 0 : Number(v);
                  const picked = students.find((s: any) => s.id === nextId);
                  setForm({
                    ...form,
                    student_id: nextId,
                    course_type: form.course_type || picked?.subject?.name || form.course_type,
                  });
                }}
                placeholder={studentPlaceholder}
                emptyMessage="No students available"
                disabled={studentDisabled}
                disabledHint={role === 'admin' ? 'Pick a teacher first' : undefined}
                required
              />
            </div>

            <div className={styles.formField}>
              <label><span className={styles.fieldIcon}>🕒</span> Class time</label>
              <input
                type="time"
                value={form.class_time ?? ''}
                onChange={(e) => setForm({ ...form, class_time: e.target.value })}
                required
              />
            </div>

            <div className={styles.formField}>
              <label><span className={styles.fieldIcon}>📚</span> Course type</label>
              <select
                value={form.course_type ?? ''}
                onChange={(e) => setForm({ ...form, course_type: e.target.value })}
                required
              >
                <option value="">Select a course</option>
                {subjects.map((s: any) => (
                  <option key={s.id} value={s.name}>{s.name}</option>
                ))}
              </select>
            </div>

            <div className={styles.formField}>
              <label><span className={styles.fieldIcon}>📅</span> Date</label>
              <input
                type="date"
                value={form.course_date}
                onChange={(e) => setForm({ ...form, course_date: e.target.value })}
                required
              />
            </div>

            <div className={styles.formField}>
              <label><span className={styles.fieldIcon}>⏱</span> Duration</label>
              <div className={styles.durationGroup}>
                <select
                  value={form.duration_hours}
                  onChange={(e) => setForm({ ...form, duration_hours: Number(e.target.value) })}
                  required
                >
                  {Array.from({ length: 9 }).map((_, i) => (
                    <option key={i} value={i}>{i}h</option>
                  ))}
                </select>
                <select
                  value={form.duration_minutes}
                  onChange={(e) => setForm({ ...form, duration_minutes: Number(e.target.value) })}
                  required
                >
                  <option value={0}>00m</option>
                  <option value={15}>15m</option>
                  <option value={30}>30m</option>
                  <option value={45}>45m</option>
                </select>
              </div>
            </div>

            <div className={styles.formField}>
              <label><span className={styles.fieldIcon}>✓</span> Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as any })}
                required
              >
                <option value="Present">Present</option>
                <option value="Absent">Absent</option>
                <option value="Free">Free</option>
              </select>
              <span className={styles.formHint}>
                {form.status === 'Absent' && 'Pending admin approval — does not consume the package.'}
                {form.status === 'Free' && 'Counted as a session but does not consume package hours.'}
                {form.status === 'Present' && 'Auto-approved, consumes package hours.'}
              </span>
            </div>
          </div>

          {/* ── Right column ── */}
          <div className={styles.formCol}>
            <div className={styles.formField}>
              <label><span className={styles.fieldIcon}>📋</span> Homework</label>
              <input
                type="text"
                value={form.homework ?? ''}
                onChange={(e) => setForm({ ...form, homework: e.target.value })}
                placeholder="What should the student practice?"
              />
            </div>

            <div className={styles.formField}>
              <label><span className={styles.fieldIcon}>⭐</span> Evaluation</label>
              <select
                value={form.evaluation_id ?? ''}
                onChange={(e) => setForm({
                  ...form,
                  evaluation_id: e.target.value ? Number(e.target.value) : undefined,
                })}
              >
                <option value="">Select an evaluation</option>
                {evaluations.map((ev: any) => (
                  <option key={ev.id} value={ev.id}>
                    {ev.name}{ev.max_percentage != null ? ` : ${ev.max_percentage}%` : ''}
                  </option>
                ))}
              </select>
            </div>

            <div className={styles.formField}>
              <label><span className={styles.fieldIcon}>📄</span> Content covered</label>
              <textarea
                rows={4}
                value={form.content ?? ''}
                onChange={(e) => setForm({ ...form, content: e.target.value })}
                placeholder="What was taught in this session?"
              />
            </div>

            <div className={styles.formField}>
              <label><span className={styles.fieldIcon}>📝</span> Notes</label>
              <textarea
                rows={4}
                value={form.notes ?? ''}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                placeholder="Internal notes — not shown to students."
              />
            </div>

            <div className={styles.formField}>
              <label><span className={styles.fieldIcon}>📷</span> Souvenir image</label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => setForm({ ...form, souvenir_image: e.target.files?.[0] ?? null })}
              />
              {form.souvenir_image && (
                <span className={styles.formHint}>{form.souvenir_image.name}</span>
              )}
            </div>

            {role === 'admin' && (
              <div className={`${styles.formField} ${styles.toggleField}`}>
                <label className={styles.toggleLabel}>
                  <input
                    type="checkbox"
                    checked={!!form.send_whatsapp}
                    onChange={(e) => setForm({ ...form, send_whatsapp: e.target.checked })}
                  />
                  <span className={styles.toggleSlider} />
                  <span className={styles.toggleText}>
                    <strong>Send WhatsApp report</strong>
                    <small>Renders the report PNG and sends it to the student's number via wasenderapi.</small>
                  </span>
                </label>
              </div>
            )}
          </div>
        </div>

        <div className={styles.formActions}>
          <Button type="button" variant="ghost" onClick={onClose}>Cancel</Button>
          <Button
            type="submit"
            isLoading={isLoading}
            disabled={
              !form.student_id ||
              (role === 'admin' && !form.teacher_id)
            }
          >
            Save course
          </Button>
        </div>
      </form>
    </Modal>
  );
}
