import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/api';
import { supabase } from '../lib/supabase';
import { Button } from '../components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { toast } from 'sonner';
import { ArrowLeft, Clock } from 'lucide-react';

export default function KitchenDisplay() {
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchOrders();
    
    // Subscribe to new orders
    const channel = supabase
      .channel('kitchen-orders')
      .on('postgres_changes', 
        { 
          event: '*', 
          schema: 'public', 
          table: 'orders'
        }, 
        () => {
          fetchOrders();
        }
      )
      .subscribe();

    // Poll every 30 seconds as fallback
    const interval = setInterval(fetchOrders, 30000);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(interval);
    };
  }, []);

  const fetchOrders = async () => {
    try {
      const response = await api.get('/orders');
      // Filter out served orders, show only active ones
      const activeOrders = response.data.filter(o => o.status !== 'served');
      setOrders(activeOrders);
    } catch (error) {
      toast.error('Failed to load orders');
    } finally {
      setLoading(false);
    }
  };

  const updateOrderStatus = async (orderId, newStatus) => {
    try {
      await api.patch(`/orders/${orderId}/status`, { status: newStatus });
      toast.success('Order status updated');
      fetchOrders();
    } catch (error) {
      toast.error('Failed to update status');
    }
  };

  const getStatusActions = (currentStatus) => {
    const actions = {
      pending: { next: 'preparing', label: 'Start Preparing', color: 'bg-blue-600' },
      preparing: { next: 'ready', label: 'Mark Ready', color: 'bg-green-600' },
      ready: { next: 'served', label: 'Mark Served', color: 'bg-gray-600' }
    };
    return actions[currentStatus];
  };

  const getStatusColor = (status) => {
    const colors = {
      pending: 'bg-yellow-500',
      preparing: 'bg-blue-500',
      ready: 'bg-green-500',
      served: 'bg-gray-500'
    };
    return colors[status] || colors.pending;
  };

  const getTimeElapsed = (createdAt) => {
    const minutes = Math.floor((new Date() - new Date(createdAt)) / 60000);
    return `${minutes} min${minutes !== 1 ? 's' : ''} ago`;
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#022C22]">
        <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#022C22] dark" data-testid="kitchen-display-page">
      {/* Header */}
      <div className="bg-[#134E4A] text-white py-6 px-6 sticky top-0 z-40 shadow-lg border-b-2 border-primary">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <button 
            onClick={() => navigate('/')} 
            className="flex items-center hover:opacity-80 transition-opacity"
            data-testid="back-home-btn"
          >
            <ArrowLeft size={24} />
          </button>
          <h1 className="font-serif text-3xl md:text-4xl font-bold" data-testid="kds-heading">
            Kitchen Display
          </h1>
          <div className="flex items-center gap-4">
            <Badge className="bg-white/20 text-white text-lg px-4 py-2" data-testid="active-orders-count">
              {orders.length} Active
            </Badge>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-6">
        {orders.length === 0 ? (
          <Card className="bg-[#134E4A] border-primary/30 text-white" data-testid="no-orders-card">
            <CardContent className="pt-12 pb-12 text-center">
              <p className="text-xl text-white/80">No active orders</p>
              <p className="text-white/60 mt-2">New orders will appear here</p>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {orders.map(order => {
              const statusAction = getStatusActions(order.status);
              return (
                <Card 
                  key={order.id} 
                  className={`bg-stone-900 border-l-4 ${getStatusColor(order.status)} border-y border-r border-stone-700 text-white shadow-lg`}
                  data-testid={`kds-order-${order.id}`}
                >
                  <CardHeader className="pb-3">
                    <div className="flex justify-between items-start">
                      <div>
                        <CardTitle className="font-serif text-2xl text-white">
                          Table #{order.table?.table_number}
                        </CardTitle>
                        <p className="text-sm text-stone-400 flex items-center gap-1 mt-1">
                          <Clock size={14} />
                          {getTimeElapsed(order.created_at)}
                        </p>
                      </div>
                      <Badge className={`${getStatusColor(order.status)} text-white text-xs px-2 py-1`}>
                        {order.status.toUpperCase()}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-4">
                    <div className="space-y-2">
                      {order.items.map(item => (
                        <div 
                          key={item.id} 
                          className="flex justify-between items-start text-sm bg-stone-800 p-2 rounded"
                          data-testid={`kds-item-${item.id}`}
                        >
                          <div className="flex-1">
                            <span className="font-semibold text-white">{item.menu_item?.name}</span>
                          </div>
                          <span className="font-bold text-primary-300 ml-2">x{item.quantity}</span>
                        </div>
                      ))}
                    </div>
                    
                    {order.notes && (
                      <div className="p-2 bg-yellow-900/30 border border-yellow-700/50 rounded text-xs">
                        <p className="font-semibold text-yellow-300">Note:</p>
                        <p className="text-yellow-100 mt-1">{order.notes}</p>
                      </div>
                    )}

                    <div className="pt-2 border-t border-stone-700">
                      <div className="flex justify-between items-center mb-3">
                        <span className="text-stone-400 text-sm">Total</span>
                        <span className="font-bold text-xl text-accent">₱{order.total.toFixed(2)}</span>
                      </div>
                      
                      {statusAction && (
                        <Button
                          onClick={() => updateOrderStatus(order.id, statusAction.next)}
                          className={`w-full ${statusAction.color} hover:opacity-90 text-white font-bold py-6 rounded-lg text-base`}
                          data-testid={`update-status-${order.id}-btn`}
                        >
                          {statusAction.label}
                        </Button>
                      )}
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
