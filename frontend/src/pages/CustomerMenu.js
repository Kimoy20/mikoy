import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api from '../lib/api';
import { Button } from '../components/ui/button';
import { Card, CardContent } from '../components/ui/card';
import { Badge } from '../components/ui/badge';
import { Textarea } from '../components/ui/textarea';
import { toast } from 'sonner';
import { Plus, Minus, ShoppingCart, ArrowLeft } from 'lucide-react';

export default function CustomerMenu() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const tableNumber = searchParams.get('table');
  
  const [menuItems, setMenuItems] = useState([]);
  const [tables, setTables] = useState([]);
  const [selectedTable, setSelectedTable] = useState(null);
  const [cart, setCart] = useState([]);
  const [notes, setNotes] = useState('');
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState('All');

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [menuRes, tablesRes] = await Promise.all([
        api.get('/menu?available=true'),
        api.get('/tables')
      ]);
      setMenuItems(menuRes.data);
      setTables(tablesRes.data);
      
      if (tableNumber) {
        const table = tablesRes.data.find(t => t.table_number === parseInt(tableNumber));
        if (table) setSelectedTable(table);
      }
    } catch (error) {
      toast.error('Failed to load menu');
    } finally {
      setLoading(false);
    }
  };

  const categories = ['All', ...new Set(menuItems.map(item => item.category))];
  
  const filteredItems = selectedCategory === 'All' 
    ? menuItems 
    : menuItems.filter(item => item.category === selectedCategory);

  const addToCart = (item) => {
    const existing = cart.find(c => c.id === item.id);
    if (existing) {
      setCart(cart.map(c => c.id === item.id ? { ...c, quantity: c.quantity + 1 } : c));
    } else {
      setCart([...cart, { ...item, quantity: 1 }]);
    }
    toast.success(`${item.name} added to bayong`);
  };

  const updateQuantity = (itemId, delta) => {
    setCart(cart.map(c => {
      if (c.id === itemId) {
        const newQty = c.quantity + delta;
        return newQty > 0 ? { ...c, quantity: newQty } : null;
      }
      return c;
    }).filter(Boolean));
  };

  const removeFromCart = (itemId) => {
    setCart(cart.filter(c => c.id !== itemId));
  };

  const totalPrice = cart.reduce((sum, item) => sum + (item.price * item.quantity), 0);
  const totalItems = cart.reduce((sum, item) => sum + item.quantity, 0);

  const handleSubmitOrder = async () => {
    if (!selectedTable) {
      toast.error('Please select a table');
      return;
    }
    if (cart.length === 0) {
      toast.error('Your bayong is empty');
      return;
    }

    setSubmitting(true);
    try {
      const orderData = {
        table_id: selectedTable.id,
        notes: notes || null,
        items: cart.map(item => ({
          menu_item_id: item.id,
          quantity: item.quantity
        }))
      };
      
      const response = await api.post('/orders', orderData);
      toast.success('Order placed successfully!');
      navigate(`/order-status/${response.data.id}`);
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to place order');
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-secondary-sand">
        <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-primary"></div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-secondary-sand pb-32" data-testid="customer-menu-page">
      {/* Header */}
      <div className="bg-primary text-white py-6 px-6 sticky top-0 z-40 shadow-lg">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <button onClick={() => navigate('/')} className="flex items-center hover:opacity-80 transition-opacity" data-testid="back-btn">
            <ArrowLeft size={24} />
          </button>
          <h1 className="font-serif text-2xl md:text-3xl font-bold" data-testid="menu-heading">Menu</h1>
          <div className="relative" data-testid="cart-icon">
            <ShoppingCart size={24} />
            {totalItems > 0 && (
              <span className="absolute -top-2 -right-2 bg-accent text-white text-xs font-bold rounded-full w-5 h-5 flex items-center justify-center">
                {totalItems}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Table Selection */}
      {!selectedTable && (
        <div className="max-w-6xl mx-auto p-6">
          <Card className="border-stone-200 shadow-md" data-testid="table-selection-card">
            <CardContent className="pt-6">
              <h2 className="font-serif text-2xl text-primary-900 mb-4">Select Your Table</h2>
              <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-6 gap-3">
                {tables.map(table => (
                  <Button
                    key={table.id}
                    onClick={() => setSelectedTable(table)}
                    variant="outline"
                    className="h-20 text-lg font-semibold border-2 border-stone-300 hover:border-primary hover:bg-primary/10 transition-all"
                    data-testid={`table-${table.table_number}-btn`}
                  >
                    {table.table_number}
                  </Button>
                ))}
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {selectedTable && (
        <div className="max-w-6xl mx-auto p-6">
          <div className="mb-6 flex items-center justify-between">
            <div>
              <p className="text-stone-600 font-medium">Table</p>
              <p className="font-serif text-2xl text-primary-900" data-testid="selected-table">#{selectedTable.table_number}</p>
            </div>
            <Button 
              variant="outline" 
              onClick={() => setSelectedTable(null)}
              className="border-stone-300"
              data-testid="change-table-btn"
            >
              Change Table
            </Button>
          </div>

          {/* Category Filter */}
          <div className="mb-6 flex gap-2 overflow-x-auto pb-2" data-testid="category-filters">
            {categories.map(cat => (
              <Button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                variant={selectedCategory === cat ? 'default' : 'outline'}
                className={selectedCategory === cat 
                  ? 'bg-primary hover:bg-primary-600 text-white rounded-full whitespace-nowrap' 
                  : 'border-stone-300 rounded-full whitespace-nowrap'}
                data-testid={`category-${cat.toLowerCase()}-btn`}
              >
                {cat}
              </Button>
            ))}
          </div>

          {/* Menu Items */}
          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6 mb-6">
            {filteredItems.map(item => (
              <Card key={item.id} className="overflow-hidden border-stone-200 shadow-md hover:shadow-lg transition-shadow group" data-testid={`menu-item-${item.id}`}>
                {item.image_url && (
                  <div className="h-48 overflow-hidden">
                    <img 
                      src={item.image_url} 
                      alt={item.name}
                      className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-300"
                    />
                  </div>
                )}
                <CardContent className="p-4 space-y-3">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="font-serif text-xl text-primary-900 font-semibold">{item.name}</h3>
                      {item.description && (
                        <p className="text-sm text-stone-600 mt-1">{item.description}</p>
                      )}
                    </div>
                    <Badge className="bg-primary-100 text-primary-900 hover:bg-primary-100">{item.category}</Badge>
                  </div>
                  <div className="flex justify-between items-center">
                    <span className="font-bold text-xl text-accent">₱{item.price.toFixed(2)}</span>
                    <Button
                      onClick={() => addToCart(item)}
                      className="bg-primary hover:bg-primary-600 text-white rounded-full px-6"
                      data-testid={`add-to-cart-${item.id}-btn`}
                    >
                      <Plus size={18} className="mr-1" />
                      Add
                    </Button>
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        </div>
      )}

      {/* Cart Drawer */}
      {cart.length > 0 && (
        <div className="fixed bottom-0 left-0 right-0 bg-white border-t-4 border-primary shadow-2xl z-50" data-testid="cart-drawer">
          <div className="max-w-6xl mx-auto p-6">
            <div className="mb-4">
              <h2 className="font-serif text-2xl text-primary-900 mb-3">Bayong (Cart)</h2>
              <div className="space-y-2 max-h-40 overflow-y-auto">
                {cart.map(item => (
                  <div key={item.id} className="flex justify-between items-center py-2 border-b border-stone-200" data-testid={`cart-item-${item.id}`}>
                    <div className="flex-1">
                      <p className="font-medium text-stone-900">{item.name}</p>
                      <p className="text-sm text-stone-600">₱{item.price.toFixed(2)} each</p>
                    </div>
                    <div className="flex items-center gap-3">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => updateQuantity(item.id, -1)}
                        className="h-8 w-8 p-0 rounded-full"
                        data-testid={`decrease-qty-${item.id}-btn`}
                      >
                        <Minus size={14} />
                      </Button>
                      <span className="font-semibold w-8 text-center" data-testid={`qty-${item.id}`}>{item.quantity}</span>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => updateQuantity(item.id, 1)}
                        className="h-8 w-8 p-0 rounded-full"
                        data-testid={`increase-qty-${item.id}-btn`}
                      >
                        <Plus size={14} />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <Textarea
              placeholder="Special instructions (optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              className="mb-4 border-stone-300"
              rows={2}
              data-testid="order-notes-input"
            />
            <div className="flex items-center justify-between mb-4">
              <span className="font-serif text-xl text-stone-900">Total</span>
              <span className="font-bold text-2xl text-accent" data-testid="total-price">₱{totalPrice.toFixed(2)}</span>
            </div>
            <Button
              onClick={handleSubmitOrder}
              disabled={submitting}
              className="w-full bg-accent hover:bg-accent/90 text-white font-bold text-xl py-8 rounded-none shadow-xl uppercase tracking-widest"
              data-testid="submit-order-btn"
            >
              {submitting ? 'Submitting...' : 'Mangaon ta!'}
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}