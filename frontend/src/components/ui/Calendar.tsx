import React, { useRef, useState, useCallback } from 'react';
import {
  startOfMonth, endOfMonth, startOfWeek, endOfWeek,
  eachDayOfInterval, format, isSameMonth, isToday, isSameDay, parseISO,
  addDays, subDays
} from 'date-fns';
import { motion } from 'framer-motion';
import styles from './Calendar.module.css';

export interface CalendarEvent {
  id: string | number;
  date: string; // ISO format or YYYY-MM-DD
  title: string;
  time?: string;
  durationHours?: number;
  statusColor?: 'success' | 'warning' | 'danger' | 'info' | 'default';
  onClick?: () => void;
}

export type ViewMode = 'month' | 'week' | 'day';

export interface CellSelection {
  date: string;        // YYYY-MM-DD
  startHour: number;   // 0-23
  durationHours: number;
}

export interface CalendarProps {
  currentDate: Date;
  events: CalendarEvent[];
  viewMode: ViewMode;
  onViewChange: (mode: ViewMode) => void;
  onPrev: () => void;
  onNext: () => void;
  onToday: () => void;
  onAddRecurrents?: () => void;
  onRefresh?: () => void;
  onCellSelect?: (selection: CellSelection) => void;
}

export const Calendar: React.FC<CalendarProps> = ({ 
  currentDate, 
  events, 
  viewMode,
  onViewChange,
  onPrev, 
  onNext, 
  onToday,
  onAddRecurrents,
  onRefresh,
  onCellSelect,
}) => {
  // Drag-select state for week/day grid
  const [dragStart, setDragStart] = useState<{ date: string; hour: number } | null>(null);
  const [dragEnd, setDragEnd] = useState<{ date: string; hour: number } | null>(null);
  const isDraggingRef = useRef(false);

  const finishSelection = useCallback(() => {
    if (!isDraggingRef.current) return;
    isDraggingRef.current = false;
    if (dragStart && dragEnd && onCellSelect) {
      const sameDay = dragStart.date === dragEnd.date;
      const date = dragStart.date <= dragEnd.date ? dragStart.date : dragEnd.date;
      const minHour = Math.min(dragStart.hour, dragEnd.hour);
      const maxHour = Math.max(dragStart.hour, dragEnd.hour);
      const durationHours = sameDay ? (maxHour - minHour) + 1 : 1;
      onCellSelect({
        date,
        startHour: sameDay ? minHour : dragStart.hour,
        durationHours: Math.min(durationHours, 8),
      });
    }
    setDragStart(null);
    setDragEnd(null);
  }, [dragStart, dragEnd, onCellSelect]);

  const isCellInSelection = (date: string, hour: number) => {
    if (!dragStart || !dragEnd) return false;
    const minDate = dragStart.date <= dragEnd.date ? dragStart.date : dragEnd.date;
    const maxDate = dragStart.date >= dragEnd.date ? dragStart.date : dragEnd.date;
    const minHour = Math.min(dragStart.hour, dragEnd.hour);
    const maxHour = Math.max(dragStart.hour, dragEnd.hour);
    return date >= minDate && date <= maxDate && hour >= minHour && hour <= maxHour;
  };

  // Date calculations based on viewMode
  let startDate: Date;
  let endDate: Date;
  let displayRange: string;

  if (viewMode === 'month') {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(monthStart);
    startDate = startOfWeek(monthStart, { weekStartsOn: 1 });
    endDate = endOfWeek(monthEnd, { weekStartsOn: 1 });
    displayRange = format(currentDate, 'MMMM yyyy');
  } else if (viewMode === 'week') {
    startDate = startOfWeek(currentDate, { weekStartsOn: 1 });
    endDate = endOfWeek(currentDate, { weekStartsOn: 1 });
    if (isSameMonth(startDate, endDate)) {
      displayRange = `${format(startDate, 'dd')} - ${format(endDate, 'dd MMM. yyyy')}`;
    } else {
      displayRange = `${format(startDate, 'dd MMM')} - ${format(endDate, 'dd MMM. yyyy')}`;
    }
  } else {
    startDate = currentDate;
    endDate = currentDate;
    displayRange = format(currentDate, 'dd MMMM yyyy');
  }

  const days = eachDayOfInterval({ start: startDate, end: endDate });
  const hours = Array.from({ length: 14 }, (_, i) => i + 6); // 6 AM to 7 PM

  const getEventsForDay = (day: Date) => {
    return events.filter(event => {
      const eventDate = parseISO(event.date);
      return isSameDay(eventDate, day);
    });
  };

  const getStatusClass = (color?: string) => {
    switch (color) {
      case 'success': return styles.eventSuccess;
      case 'warning': return styles.eventWarning;
      case 'danger': return styles.eventDanger;
      case 'info': return styles.eventInfo;
      default: return styles.eventDefault;
    }
  };

  const renderHeader = () => (
    <div className={styles.header}>
      <div className={styles.headerLeft}>
        <div className={styles.navGroup}>
          <button className={styles.navBtn} onClick={onPrev}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="15 18 9 12 15 6" />
            </svg>
          </button>
          <button className={styles.todayBtn} onClick={onToday}>
            Today
          </button>
          <button className={styles.navBtn} onClick={onNext}>
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <polyline points="9 18 15 12 9 6" />
            </svg>
          </button>
        </div>
        <h2 className={styles.dateRangeText}>{displayRange}</h2>
      </div>

      <div className={styles.headerRight}>
        {onAddRecurrents && (
          <button className={styles.purpleBtn} onClick={onAddRecurrents}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mr-2">
              <polyline points="1 4 1 10 7 10" />
              <polyline points="23 20 23 14 17 14" />
              <path d="M20.49 9A9 9 0 0 0 5.64 5.64L1 10m22 4l-4.64 4.36A9 9 0 0 1 3.51 15" />
            </svg>
            Course Recurrents
          </button>
        )}
        
        {onRefresh && (
          <button className={styles.greenBtn} onClick={onRefresh}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="mr-2">
              <polyline points="23 4 23 10 17 10" />
              <polyline points="1 20 1 14 7 14" />
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
            </svg>
            Refresh
          </button>
        )}

        <div className={styles.viewToggles}>
          <button 
            className={`${styles.toggleBtn} ${viewMode === 'month' ? styles.toggleActive : ''}`}
            onClick={() => onViewChange('month')}
          >
            Month
          </button>
          <button 
            className={`${styles.toggleBtn} ${viewMode === 'week' ? styles.toggleActive : ''}`}
            onClick={() => onViewChange('week')}
          >
            Week
          </button>
          <button 
            className={`${styles.toggleBtn} ${viewMode === 'day' ? styles.toggleActive : ''}`}
            onClick={() => onViewChange('day')}
          >
            Day
          </button>
        </div>
      </div>
    </div>
  );

  const renderMonthGrid = () => (
    <div className={styles.grid}>
      {/* Weekday Headers */}
      {['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((day, i) => (
        <div key={i} className={styles.weekDayCell}>
          {day}
        </div>
      ))}

      {/* Days */}
      {days.map((day, i) => {
        const dayEvents = getEventsForDay(day);
        const isCurrentMonth = isSameMonth(day, currentDate);
        const isCurrentDay = isToday(day);

        return (
          <motion.div
            key={day.toString()}
            className={`${styles.dayCell} ${!isCurrentMonth ? styles.dayOutside : ''} ${isCurrentDay ? styles.dayToday : ''}`}
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ delay: i * 0.01 }}
            onClick={(e) => {
              const target = e.target as HTMLElement;
              if (target.closest(`.${styles.event}`)) return;
              onCellSelect?.({
                date: format(day, 'yyyy-MM-dd'),
                startHour: 9,
                durationHours: 1,
              });
            }}
            style={{ cursor: onCellSelect ? 'pointer' : 'default' }}
          >
            <div className={styles.dayHeader}>
              <span className={styles.dayNumber}>{format(day, 'd')}</span>
            </div>
            <div className={styles.eventsContainer}>
              {dayEvents.map(event => (
                <div
                  key={event.id}
                  onClick={(e) => {
                    e.stopPropagation();
                    event.onClick?.();
                  }}
                  className={`${styles.event} ${getStatusClass(event.statusColor)}`}
                  title={event.title}
                >
                  {event.time && <span className={styles.eventTime}>{event.time}</span>}
                  <span className={styles.eventTitle}>{event.title}</span>
                </div>
              ))}
            </div>
          </motion.div>
        );
      })}
    </div>
  );

  const renderWeekGrid = () => (
    <div className={styles.weekGridContainer}>
      <div className={styles.weekGridHeader}>
        <div className={styles.timeColumnHeader}></div>
        {days.map((day, i) => (
          <div key={i} className={styles.weekDayHeaderCell}>
            <div className={styles.weekDayName}>{format(day, 'EEE').toUpperCase()}</div>
            <div className={styles.weekDayNum}>{format(day, 'dd')}</div>
          </div>
        ))}
      </div>
      
      <div className={styles.weekGridBody}>
        {/* Time Labels */}
        <div className={styles.timeLabelsColumn}>
          {hours.map(hour => (
            <div key={hour} className={styles.timeLabelCell}>
              {hour} h
            </div>
          ))}
        </div>
        
        {/* Day Columns with hour slots */}
        {days.map((day, dIdx) => {
          const dayKey = format(day, 'yyyy-MM-dd');
          return (
          <div key={dIdx} className={styles.dayColumn}>
            {hours.map(hour => {
              const inSel = isCellInSelection(dayKey, hour);
              return (
                <div
                  key={hour}
                  className={`${styles.hourCell} ${inSel ? styles.hourCellSelected : ''}`}
                  onMouseDown={(e) => {
                    if ((e.target as HTMLElement).closest(`.${styles.weekEvent}`)) return;
                    e.preventDefault();
                    isDraggingRef.current = true;
                    setDragStart({ date: dayKey, hour });
                    setDragEnd({ date: dayKey, hour });
                  }}
                  onMouseEnter={() => {
                    if (isDraggingRef.current) {
                      setDragEnd({ date: dayKey, hour });
                    }
                  }}
                  onMouseUp={finishSelection}
                  style={{ cursor: onCellSelect ? 'crosshair' : 'default' }}
                />
              );
            })}
            
            {/* Render Events Absolute positioned */}
            {getEventsForDay(day).map((event, eIdx) => {
              // Parse time to calculate top offset
              let topOffset = 0;
              let height = 60; // default 1 hour = 60px
              if (event.time) {
                try {
                  const isPM = event.time.toLowerCase().includes('pm');
                  const match = event.time.match(/(\d+):(\d+)/);
                  if (match) {
                    let h = parseInt(match[1]);
                    let m = parseInt(match[2]);
                    if (isPM && h !== 12) h += 12;
                    if (!isPM && h === 12) h = 0;
                    
                    const hoursFromStart = h - hours[0];
                    topOffset = hoursFromStart * 60 + (m / 60) * 60;
                  }
                } catch(e) {}
              }
              
              if (event.durationHours) {
                height = event.durationHours * 60;
              }

              return (
                <motion.div
                  key={event.id}
                  initial={{ opacity: 0, y: topOffset + 10 }}
                  animate={{ opacity: 1, y: topOffset }}
                  onClick={(e) => {
                    e.stopPropagation();
                    event.onClick?.();
                  }}
                  className={`${styles.weekEvent} ${getStatusClass(event.statusColor)}`}
                  style={{ top: `${topOffset}px`, height: `${height}px` }}
                  title={event.title}
                >
                  <div className={styles.weekEventHeader}>
                    <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                      <circle cx="12" cy="12" r="10" />
                      <polyline points="12 6 12 12 16 14" />
                    </svg>
                  </div>
                  <div className={styles.weekEventTitle}>{event.title}</div>
                  <div className={styles.weekEventTime}>{event.time} - {event.durationHours || 1}h</div>
                </motion.div>
              );
            })}
          </div>
          );
        })}
      </div>
    </div>
  );

  return (
    <div
      className={styles.calendarContainer}
      onMouseUp={finishSelection}
      onMouseLeave={() => {
        if (isDraggingRef.current) finishSelection();
      }}
    >
      {renderHeader()}
      {viewMode === 'month' ? renderMonthGrid() : renderWeekGrid()}
    </div>
  );
};

export default Calendar;
