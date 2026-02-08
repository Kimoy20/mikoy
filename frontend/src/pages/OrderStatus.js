import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import api from '../lib/api';
import { supabase } from '../lib/supabase';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Button } from '../components/ui/button';
import { ArrowLeft, Clock, CheckCircle2, ChefHat, UtensilsCrossed } from 'lucide-react';
import { toast } from 'sonner';

export default function OrderStatus() {
  const { orderId } = useParams();
  const navigate = useNavigate();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchOrder();
    
    // Subscribe to order updates
    const channel = supabase
      .channel('order-updates')
      .on('postgres_changes', 
        { 
          event: 'UPDATE', 
          schema: 'public', 
          table: 'orders',
          filter: `id=eq.${orderId}`
        }, 
        (payload) => {
          setOrder(prev => ({ ...prev, ...payload.new }));
          toast.success('Order status updated!');
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [orderId]);

  const fetchOrder = async () => {
    try {
      const response = await api.get(`/orders/${orderId}`);
      setOrder(response.data);
    } catch (error) {
      toast.error('Failed to load order');
    } finally {
      setLoading(false);
    }
  };

  const getStatusConfig = (status) => {
    const configs = {
      pending: {
        label: 'Gipasa na',
        color: 'bg-yellow-100 text-yellow-800',
        icon: <Clock size={24} />,
        description: 'Your order has been received'
      },
      preparing: {
        label: 'Giluto pa',
        color: 'bg-blue-100 text-blue-800',
        icon: <ChefHat size={24} />,
        description: 'Chef is preparing your food'
      },
      ready: {
        label: 'Andam na',
        color: 'bg-green-100 text-green-800',
        icon: <CheckCircle2 size={24} />,
        description: 'Your order is ready!'
      },
      served: {
        label: 'Nahatag na',
        color: 'bg-gray-100 text-gray-800',
        icon: <UtensilsCrossed size={24} />,
        description: 'Enjoy your meal!'
      }
    };
    return configs[status] || configs.pending;
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-secondary-sand">
        <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-primary"></div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-secondary-sand">
        <Card>
          <CardContent className="pt-6">
            <p className="text-stone-600">Order not found</p>
          </CardContent>
        </Card>
      </div>
    );
  }

  const statusConfig = getStatusConfig(order.status);

  return (
    <div className="min-h-screen bg-secondary-sand" data-testid="order-status-page">
      {/* Header */}
      <div className="bg-primary text-white py-6 px-6">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <button onClick={() => navigate('/')} className="flex items-center hover:opacity-80 transition-opacity" data-testid="back-home-btn">
            <ArrowLeft size={24} />
          </button>
          <h1 className="font-serif text-2xl md:text-3xl font-bold">Order Status</h1>
          <div className="w-6"></div>
        </div>
      </div>

      <div className="max-w-4xl mx-auto p-6 space-y-6">
        {/* Status Card */}
        <Card className="border-stone-200 shadow-lg" data-testid="status-card">
          <CardContent className="pt-6 text-center space-y-4">
            <div className={`inline-flex items-center justify-center w-20 h-20 rounded-full ${statusConfig.color}`}>
              {statusConfig.icon}
            </div>
            <div>
              <Badge className={`${statusConfig.color} text-lg px-4 py-2 font-semibold`} data-testid="order-status">
                {statusConfig.label}
              </Badge>
              <p className="mt-2 text-stone-600">{statusConfig.description}</p>
            </div>
          </CardContent>
        </Card>

        {/* Order Details */}
        <Card className="border-stone-200 shadow-md" data-testid="order-details-card">
          <CardHeader>
            <CardTitle className="font-serif text-primary-900">Order Details</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex justify-between text-sm">
              <span className="text-stone-600">Order ID</span>
              <span className="font-mono font-semibold text-stone-900" data-testid="order-id">{order.id.slice(0, 8)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-stone-600">Table</span>
              <span className="font-semibold text-stone-900" data-testid="order-table">#{order.table?.table_number}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-stone-600">Time</span>
              <span className="font-semibold text-stone-900">
                {new Date(order.created_at).toLocaleTimeString('en-US', { 
                  hour: '2-digit', 
                  minute: '2-digit' 
                })}
              </span>
            </div>
          </CardContent>
        </Card>

        {/* Order Items */}
        <Card className="border-stone-200 shadow-md" data-testid="order-items-card">
          <CardHeader>
            <CardTitle className="font-serif text-primary-900">Items</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-3">
              {order.items.map(item => (
                <div key={item.id} className="flex justify-between items-center py-2 border-b border-stone-200 last:border-0" data-testid={`order-item-${item.id}`}>
                  <div>
                    <p className="font-medium text-stone-900">{item.menu_item?.name}</p>
                    <p className="text-sm text-stone-600">Qty: {item.quantity}</p>
                  </div>
                  <span className="font-semibold text-stone-900">₱{(item.price * item.quantity).toFixed(2)}</span>
                </div>
              ))}
            </div>
            {order.notes && (
              <div className="mt-4 p-3 bg-yellow-50 rounded-lg border border-yellow-200">
                <p className="text-sm font-medium text-yellow-900">Special Instructions:</p>
                <p className="text-sm text-yellow-800 mt-1">{order.notes}</p>
              </div>
            )}
            <div className="flex justify-between items-center mt-6 pt-4 border-t-2 border-stone-300">
              <span className="font-serif text-xl text-stone-900">Total</span>
              <span className="font-bold text-2xl text-accent" data-testid="order-total">₱{order.total.toFixed(2)}</span>
            </div>
          </CardContent>
        </Card>

        {/* Progress Timeline */}
        <Card className="border-stone-200 shadow-md" data-testid="progress-timeline">
          <CardHeader>
            <CardTitle className="font-serif text-primary-900">Order Progress</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-4">
              {['pending', 'preparing', 'ready', 'served'].map((status, idx) => {
                const config = getStatusConfig(status);
                const currentIndex = ['pending', 'preparing', 'ready', 'served'].indexOf(order.status);
                const isComplete = idx <= currentIndex;
                const isCurrent = idx === currentIndex;
                
                return (
                  <div key={status} className="flex items-center gap-3">
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center ${
                      isComplete ? 'bg-primary text-white' : 'bg-stone-200 text-stone-400'
                    }`}>
                      {isComplete ? <CheckCircle2 size={20} /> : <Clock size={20} />}
                    </div>
                    <div className="flex-1">
                      <p className={`font-medium ${
                        isCurrent ? 'text-primary-900' : isComplete ? 'text-stone-700' : 'text-stone-400'
                      }`}>
                        {config.label}
                      </p>
                      <p className="text-sm text-stone-500">{config.description}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </CardContent>
        </Card>

        <Button
          onClick={() => navigate('/order')}
          className="w-full bg-primary hover:bg-primary-600 text-white font-semibold py-6 rounded-full shadow-lg"
          data-testid="new-order-btn"
        >
          Place Another Order
        </Button>
      </div>
    </div>
  );
}