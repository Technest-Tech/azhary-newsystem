import React, { useState, useEffect } from 'react';
import { useTranslation } from 'react-i18next';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import styles from './CourseRecurrentsModal.module.css';

interface CourseRecurrentsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit?: (data: any) => void;
}

const CourseRecurrentsModal: React.FC<CourseRecurrentsModalProps> = ({ isOpen, onClose, onSubmit }) => {
  const { t } = useTranslation();
  const [mounted, setMounted] = useState(false);
  const [formData, setFormData] = useState({
    student: '',
    dayOfWeek: 'Monday',
    durationH: '1',
    durationM: '0',
    time: '10:00',
    course: '',
    repetitionType: 'Weekly',
    startDate: '2026-04-29'
  });

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleChange = (field: string, value: string) => {
    setFormData(prev => ({ ...prev, [field]: value }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (onSubmit) onSubmit(formData);
    onClose();
  };

  const modalContent = (
    <AnimatePresence>
      {isOpen && (
        <div className={styles.overlay}>
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className={styles.backdrop}
            onClick={onClose}
          />
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            className={styles.modal}
          >
            {/* Header */}
            <div className={styles.header}>
              <h2 className={styles.title}>{t('recurrents_modal.title')}</h2>
              <button onClick={onClose} className={styles.closeButton}>
                <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            {/* Form Body */}
            <div className={styles.body}>
              <form id="recurrent-form" onSubmit={handleSubmit} className={styles.formGrid}>

                {/* Column 1 */}
                <div className={styles.formColumn}>
                  <div className={styles.formGroup}>
                    <label className={styles.label}>
                      <svg className={`${styles.labelIcon} ${styles.labelIconPrimary}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                        <circle cx="12" cy="7" r="4" />
                      </svg>
                      {t('recurrents_modal.student_name')}
                    </label>
                    <input
                      type="text"
                      placeholder={t('recurrents_modal.student_search')}
                      value={formData.student}
                      onChange={(e) => handleChange('student', e.target.value)}
                      className={styles.input}
                      style={{ marginBottom: '8px' }}
                    />
                    <select className={styles.input}>
                      <option value="">{t('recurrents_modal.select_student')}</option>
                    </select>
                  </div>

                  <div className={styles.formGroup}>
                    <label className={styles.label}>
                      <svg className={`${styles.labelIcon} ${styles.labelIconInfo}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="12" cy="12" r="10" />
                        <polyline points="12 6 12 12 16 14" />
                      </svg>
                      {t('courses.time')}
                    </label>
                    <input
                      type="time"
                      value={formData.time}
                      onChange={(e) => handleChange('time', e.target.value)}
                      className={styles.input}
                    />
                  </div>

                  <div className={styles.formGroup}>
                    <label className={styles.label}>
                      <svg className={`${styles.labelIcon} ${styles.labelIconPrimary}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <rect x="4" y="4" width="16" height="16" rx="2" ry="2" />
                        <rect x="9" y="9" width="6" height="6" />
                      </svg>
                      {t('recurrents_modal.course')}
                    </label>
                    <select className={styles.input}>
                      <option value="">{t('recurrents_modal.select_course')}</option>
                    </select>
                  </div>

                  <div className={styles.formGroup}>
                    <label className={styles.label}>
                      <svg className={`${styles.labelIcon} ${styles.labelIconInfo}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                        <line x1="16" y1="2" x2="16" y2="6" />
                        <line x1="8" y1="2" x2="8" y2="6" />
                        <line x1="3" y1="10" x2="21" y2="10" />
                      </svg>
                      {t('recurrents_modal.start_date')}
                    </label>
                    <input
                      type="date"
                      value={formData.startDate}
                      onChange={(e) => handleChange('startDate', e.target.value)}
                      className={styles.input}
                    />
                  </div>
                </div>

                {/* Column 2 */}
                <div className={styles.formColumn}>
                  <div className={styles.formGroup}>
                    <label className={styles.label}>
                      <svg className={`${styles.labelIcon} ${styles.labelIconPrimary}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                        <line x1="16" y1="2" x2="16" y2="6" />
                        <line x1="8" y1="2" x2="8" y2="6" />
                        <line x1="3" y1="10" x2="21" y2="10" />
                      </svg>
                      {t('recurrents_modal.day_of_week')}
                    </label>
                    <select
                      value={formData.dayOfWeek}
                      onChange={(e) => handleChange('dayOfWeek', e.target.value)}
                      className={styles.input}
                    >
                      <option value="Monday">{t('timetable.monday')}</option>
                      <option value="Tuesday">{t('timetable.tuesday')}</option>
                      <option value="Wednesday">{t('timetable.wednesday')}</option>
                      <option value="Thursday">{t('timetable.thursday')}</option>
                      <option value="Friday">{t('timetable.friday')}</option>
                      <option value="Saturday">{t('timetable.saturday')}</option>
                      <option value="Sunday">{t('timetable.sunday')}</option>
                    </select>
                  </div>

                  <div className={styles.formGroup}>
                    <label className={styles.label}>
                      <svg className={`${styles.labelIcon} ${styles.labelIconInfo}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <circle cx="12" cy="12" r="10" />
                        <polyline points="12 6 12 12 16 14" />
                      </svg>
                      {t('recurrents_modal.duration')}
                    </label>
                    <div className={styles.durationWrapper}>
                      <div className={styles.durationInputGroup}>
                        <input
                          type="number"
                          min="0"
                          value={formData.durationH}
                          onChange={(e) => handleChange('durationH', e.target.value)}
                          className={styles.durationInput}
                        />
                        <span className={styles.durationLabel}>h</span>
                      </div>
                      <div className={styles.durationInputGroup}>
                        <input
                          type="number"
                          min="0"
                          max="59"
                          value={formData.durationM}
                          onChange={(e) => handleChange('durationM', e.target.value)}
                          className={styles.durationInput}
                        />
                        <span className={styles.durationLabel}>m</span>
                      </div>
                    </div>
                  </div>

                  <div className={styles.formGroup}>
                    <label className={styles.label}>
                      <svg className={`${styles.labelIcon} ${styles.labelIconPrimary}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                        <polyline points="1 4 1 10 7 10" />
                        <polyline points="23 20 23 14 17 14" />
                      </svg>
                      {t('recurrents_modal.repetition_type')}
                    </label>
                    <input
                      type="text"
                      readOnly
                      value={formData.repetitionType}
                      className={`${styles.input} ${styles.inputReadonly}`}
                    />
                  </div>
                </div>

              </form>
            </div>

            {/* Footer */}
            <div className={styles.footer}>
              <button type="submit" form="recurrent-form" className={styles.submitBtn}>
                <svg className={styles.submitIcon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                  <polyline points="1 4 1 10 7 10" />
                  <polyline points="23 20 23 14 17 14" />
                  <path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15" />
                </svg>
                {t('recurrents_modal.generate')}
              </button>
            </div>

          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );

  if (!mounted) return null;
  return createPortal(modalContent, document.body);
};

export default CourseRecurrentsModal;
