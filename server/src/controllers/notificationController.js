const supabase = require('../config/supabaseClient');

/**
 * Helper: Notify a single user (non-blocking)
 */
const notifyUser = async ({ userId, title, message }) => {
  try {
    if (!userId) return;
    await supabase.from('notifications').insert({
      user_id: userId,
      title,
      message,
      is_read: false
    });
  } catch (err) {
    console.warn('[Notifications] notifyUser warning:', err.message);
  }
};

/**
 * Helper: Notify all student users (non-blocking)
 */
const notifyAllStudents = async ({ title, message }) => {
  try {
    const { data: students, error } = await supabase
      .from('profiles')
      .select('id')
      .eq('role', 'student');

    if (error || !Array.isArray(students) || students.length === 0) return;

    const rows = students.map((s) => ({
      user_id: s.id,
      title,
      message,
      is_read: false
    }));

    await supabase.from('notifications').insert(rows);
  } catch (err) {
    console.warn('[Notifications] notifyAllStudents warning:', err.message);
  }
};

/**
 * GET /api/notifications
 * Fetch logged-in user's notifications ordered by created_at desc + unreadCount
 */
const getNotifications = async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('notifications')
      .select('id, user_id, title, message, is_read, created_at')
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false })
      .limit(50);

    if (error) return next(new Error(error.message));

    const notifications = data || [];
    const unreadCount = notifications.filter((n) => !n.is_read).length;

    return res.json({
      success: true,
      unreadCount,
      notifications
    });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/notifications/:id/read
 * Mark a single notification as read for the logged-in user
 */
const markAsRead = async (req, res, next) => {
  try {
    const { data, error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('id', req.params.id)
      .eq('user_id', req.user.id)
      .select()
      .maybeSingle();

    if (error) return next(new Error(error.message));
    if (!data) {
      return res.status(404).json({ success: false, message: 'Notification not found.' });
    }

    return res.json({ success: true, notification: data });
  } catch (err) {
    next(err);
  }
};

/**
 * PATCH /api/notifications/read-all
 * Mark all notifications as read for the logged-in user
 */
const markAllAsRead = async (req, res, next) => {
  try {
    const { error } = await supabase
      .from('notifications')
      .update({ is_read: true })
      .eq('user_id', req.user.id)
      .eq('is_read', false);

    if (error) return next(new Error(error.message));

    return res.json({ success: true, message: 'All notifications marked as read.' });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getNotifications,
  markAsRead,
  markAllAsRead,
  notifyUser,
  notifyAllStudents
};
