'use client';

import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { Student } from '@/types';
import { useCreateStudent, useUpdateStudent } from '@/hooks/useStudents';
import { useTeachers } from '@/hooks/useTeachers';
import { useSubjects } from '@/hooks/useSettings';
import Input from '@/components/ui/Input';
import Button from '@/components/ui/Button';
import Select from '@/components/ui/Select';
import Modal from '@/components/ui/Modal';
import styles from '../students.module.css';

interface StudentFormProps {
  isOpen: boolean;
  onClose: () => void;
  student?: Student | null;
}

const EMPTY: Record<string, any> = {
  name: '',
  email: '',
  phone: '',
  section: '',
  package_number: 1,
  subject_id: '',
  hour_rate: 0,
  package_rate: 200,
  teacher_id: '',
  teacher_rate: 0,
};

export default function StudentForm({ isOpen, onClose, student }: StudentFormProps) {
  const { t } = useTranslation();
  const createMutation = useCreateStudent();
  const updateMutation = useUpdateStudent();
  const { data: teachersData } = useTeachers(1, 100, false);
  const { data: subjectsData } = useSubjects();

  const isEditing = !!student;
  const isLoading = createMutation.isPending || updateMutation.isPending;

  const [form, setForm] = useState(EMPTY);

  useEffect(() => {
    if (!isOpen) return;
    setForm(
      student
        ? {
            name: student.name ?? '',
            email: student.email ?? '',
            phone: student.phone ?? '',
            section: student.section ?? '',
            package_number: student.package_number ?? 1,
            subject_id: student.subject_id ?? '',
            hour_rate: student.hour_rate ?? 0,
            package_rate: student.package_rate ?? 200,
            teacher_id: student.teacher_id ?? '',
            teacher_rate: student.teacher_rate ?? 0,
          }
        : { ...EMPTY }
    );
  }, [student, isOpen]);

  const set = (key: string, val: unknown) =>
    setForm((prev) => ({ ...prev, [key]: val }));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const payload = { ...form };
    if (!payload.section) delete payload.section;
    if (!payload.subject_id) delete payload.subject_id;
    if (!payload.teacher_id) delete payload.teacher_id;

    if (isEditing && student) {
      await updateMutation.mutateAsync({ id: student.id, data: payload });
    } else {
      await createMutation.mutateAsync(payload);
    }
    onClose();
  };

  const teacherOptions = (
    Array.isArray(teachersData?.data)
      ? teachersData.data
      : Array.isArray(teachersData)
      ? teachersData
      : []
  ).map((t: any) => ({ value: t.id, label: t.name }));

  const subjectOptions = (Array.isArray(subjectsData) ? subjectsData : []).map(
    (s: any) => ({ value: s.id, label: s.name })
  );

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={isEditing ? t('student_form.edit_title') : t('student_form.add_title')}
      size="lg"
    >
      <form onSubmit={handleSubmit}>
        <div className={styles.formGrid}>

          {/* Full Name — full width */}
          <div className={styles.formGridFull}>
            <Input
              label={t('student_form.full_name')}
              placeholder={t('student_form.full_name')}
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              required
            />
          </div>

          {/* Email */}
          <Input
            type="email"
            label={t('login.email_label')}
            placeholder={t('student_form.email_placeholder')}
            value={form.email}
            onChange={(e) => set('email', e.target.value)}
            required
            dir="ltr"
          />

          {/* Phone */}
          <Input
            label={t('student_form.phone')}
            placeholder="+1234567890"
            value={form.phone}
            onChange={(e) => set('phone', e.target.value)}
            required
            dir="ltr"
          />

          {/* Section */}
          <Select
            label={t('student_form.section')}
            options={[
              { value: 'A', label: t('student_form.section_a') },
              { value: 'B', label: t('student_form.section_b') },
              { value: 'C', label: t('student_form.section_c') },
              { value: 'D', label: t('student_form.section_d') },
            ]}
            value={form.section}
            onChange={(val) => set('section', val)}
            placeholder={t('student_form.select_section')}
          />

          {/* Package Number */}
          <Input
            type="number"
            label={t('student_form.package_number')}
            placeholder="1"
            value={form.package_number}
            onChange={(e) => set('package_number', e.target.value)}
            required
            min={1}
          />

          {/* Course / Subject */}
          <Select
            label={t('student_form.course_subject')}
            options={subjectOptions}
            value={form.subject_id}
            onChange={(val) => set('subject_id', val)}
            placeholder={t('student_form.select_course')}
          />

          {/* Hour Rate */}
          <Input
            type="number"
            label={t('student_form.hour_rate')}
            placeholder="25.00"
            value={form.hour_rate}
            onChange={(e) => set('hour_rate', e.target.value)}
            required
            min={0}
            step={0.01}
          />

          {/* Package Rate */}
          <Input
            type="number"
            label={t('student_form.package_rate')}
            placeholder="200.00"
            value={form.package_rate}
            onChange={(e) => set('package_rate', e.target.value)}
            required
            min={0}
            step={0.01}
          />

          {/* Assign Teacher */}
          <Select
            label={t('student_form.assign_teacher')}
            options={teacherOptions}
            value={form.teacher_id}
            onChange={(val) => set('teacher_id', val)}
            placeholder={t('student_form.select_teacher')}
          />

          {/* Teacher Rate */}
          <Input
            type="number"
            label={t('student_form.teacher_rate')}
            placeholder="15.00"
            value={form.teacher_rate}
            onChange={(e) => set('teacher_rate', e.target.value)}
            min={0}
            step={0.01}
          />

        </div>

        <div className={styles.formActions}>
          <Button variant="secondary" onClick={onClose} type="button">{t('common.cancel')}</Button>
          <Button variant="primary" type="submit" isLoading={isLoading}>
            {isEditing ? t('student_form.save_changes') : t('student_form.create_student')}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
