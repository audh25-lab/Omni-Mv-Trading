import { useState } from "react";
import { trpc } from "@/lib/trpc";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Bell, Trash2, Check, Pin } from "lucide-react";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";

export function NotificationCenter() {
  const [isOpen, setIsOpen] = useState(false);

  // Queries
  const { data: notifications, refetch: refetchNotifications } = trpc.notification.list.useQuery({
    limit: 20,
  });
  const { data: unreadCount } = trpc.notification.unreadCount.useQuery();

  // Mutations
  const markAsReadMutation = trpc.notification.markAsRead.useMutation({
    onSuccess: () => {
      refetchNotifications();
    },
  });

  const markAllAsReadMutation = trpc.notification.markAllAsRead.useMutation({
    onSuccess: () => {
      refetchNotifications();
    },
  });

  const deleteNotificationMutation = trpc.notification.delete.useMutation({
    onSuccess: () => {
      refetchNotifications();
      toast.success("Notification deleted");
    },
  });

  const togglePinMutation = trpc.notification.togglePin.useMutation({
    onSuccess: () => {
      refetchNotifications();
    },
  });

  const handleMarkAsRead = (notificationId: number) => {
    markAsReadMutation.mutate({ notificationId });
  };

  const handleDelete = (notificationId: number) => {
    deleteNotificationMutation.mutate({ notificationId });
  };

  const handleTogglePin = (notificationId: number) => {
    togglePinMutation.mutate({ notificationId });
  };

  const getNotificationIcon = (type: string) => {
    const icons: Record<string, string> = {
      trade_executed: "🔄",
      price_alert: "📊",
      risk_alert: "⚠️",
      strategy_alert: "🤖",
      sentiment_alert: "📰",
      portfolio_alert: "💼",
      system_alert: "⚙️",
    };
    return icons[type] || "📬";
  };

  const getPriorityColor = (priority: string) => {
    const colors: Record<string, string> = {
      low: "text-blue-500",
      medium: "text-yellow-500",
      high: "text-orange-500",
      critical: "text-red-500",
    };
    return colors[priority] || "text-gray-500";
  };

  return (
    <div className="relative">
      {/* Notification Bell */}
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="relative p-2 text-foreground hover:bg-accent/10 rounded-lg transition-colors"
      >
        <Bell className="w-5 h-5" />
        {unreadCount && unreadCount > 0 && (
          <span className="absolute top-0 right-0 w-5 h-5 bg-red-500 text-white text-xs rounded-full flex items-center justify-center font-bold">
            {unreadCount > 99 ? "99+" : unreadCount}
          </span>
        )}
      </button>

      {/* Notification Dropdown */}
      {isOpen && (
        <div className="absolute right-0 top-12 w-96 bg-card border border-border rounded-lg shadow-lg z-50">
          {/* Header */}
          <div className="flex items-center justify-between p-4 border-b border-border">
            <h3 className="font-semibold text-foreground">Notifications</h3>
            {unreadCount && unreadCount > 0 && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => markAllAsReadMutation.mutate()}
              >
                Mark all as read
              </Button>
            )}
          </div>

          {/* Notifications List */}
          <div className="max-h-96 overflow-y-auto">
            {notifications && notifications.length > 0 ? (
              notifications.map((notification) => (
                <div
                  key={notification.id}
                  className={`p-4 border-b border-border hover:bg-accent/5 transition-colors ${
                    !notification.isRead ? "bg-accent/5" : ""
                  }`}
                >
                  <div className="flex items-start gap-3">
                    {/* Icon */}
                    <span className="text-xl mt-1">
                      {getNotificationIcon(notification.type)}
                    </span>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="font-medium text-foreground text-sm">
                            {notification.title}
                          </p>
                          <p className="text-xs text-muted-foreground mt-1">
                            {notification.message}
                          </p>
                        </div>
                        {notification.priority && (
                          <span className={`text-xs font-semibold ${getPriorityColor(notification.priority)}`}>
                            {notification.priority.toUpperCase()}
                          </span>
                        )}
                      </div>

                      {/* Timestamp */}
                      <p className="text-xs text-muted-foreground mt-2">
                        {formatDistanceToNow(new Date(notification.createdAt), { addSuffix: true })}
                      </p>
                    </div>

                    {/* Actions */}
                    <div className="flex items-center gap-1 ml-2">
                      {!notification.isRead && (
                        <button
                          onClick={() => handleMarkAsRead(notification.id)}
                          className="p-1 hover:bg-accent/10 rounded transition-colors"
                          title="Mark as read"
                        >
                          <Check className="w-4 h-4 text-green-500" />
                        </button>
                      )}
                      <button
                        onClick={() => handleTogglePin(notification.id)}
                        className="p-1 hover:bg-accent/10 rounded transition-colors"
                        title={notification.isPinned ? "Unpin" : "Pin"}
                      >
                        <Pin
                          className={`w-4 h-4 ${
                            notification.isPinned ? "text-accent fill-accent" : "text-muted-foreground"
                          }`}
                        />
                      </button>
                      <button
                        onClick={() => handleDelete(notification.id)}
                        className="p-1 hover:bg-red-500/10 rounded transition-colors"
                        title="Delete"
                      >
                        <Trash2 className="w-4 h-4 text-red-500" />
                      </button>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="p-8 text-center text-muted-foreground">
                <Bell className="w-8 h-8 mx-auto mb-2 opacity-50" />
                <p>No notifications yet</p>
              </div>
            )}
          </div>

          {/* Footer */}
          <div className="p-3 border-t border-border bg-accent/5">
            <Button variant="ghost" size="sm" className="w-full text-xs">
              View all notifications
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * Notification Toast Component
 * Used for real-time notifications
 */
export function NotificationToast({ notification }: { notification: any }) {
  const deleteNotificationMutation = trpc.notification.delete.useMutation();

  const handleDismiss = () => {
    deleteNotificationMutation.mutate({ notificationId: notification.id });
  };

  return (
    <div className="flex items-start gap-3 p-4 bg-card border border-border rounded-lg shadow-lg">
      <span className="text-xl">{getNotificationIcon(notification.type)}</span>
      <div className="flex-1">
        <p className="font-medium text-foreground">{notification.title}</p>
        <p className="text-sm text-muted-foreground">{notification.message}</p>
      </div>
      <button
        onClick={handleDismiss}
        className="text-muted-foreground hover:text-foreground transition-colors"
      >
        ✕
      </button>
    </div>
  );
}

function getNotificationIcon(type: string): string {
  const icons: Record<string, string> = {
    trade_executed: "🔄",
    price_alert: "📊",
    risk_alert: "⚠️",
    strategy_alert: "🤖",
    sentiment_alert: "📰",
    portfolio_alert: "💼",
    system_alert: "⚙️",
  };
  return icons[type] || "📬";
}
