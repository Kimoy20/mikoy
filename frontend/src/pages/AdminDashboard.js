import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../lib/api';
import { Button } from '../components/ui/button';
import { Input } from '../components/ui/input';
import { Label } from '../components/ui/label';
import { Textarea } from '../components/ui/textarea';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/card';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '../components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '../components/ui/select';
import { Switch } from '../components/ui/switch';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/ui/tabs';
import { Badge } from '../components/ui/badge';
import { toast } from 'sonner';
import { ArrowLeft, Plus, Edit, Trash2, QrCode, Download } from 'lucide-react';

export default function AdminDashboard() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState('menu');
  const [menuItems, setMenuItems] = useState([]);
  const [tables, setTables] = useState([]);
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [menuRes, tablesRes, ordersRes] = await Promise.all([
        api.get('/menu'),
        api.get('/tables'),
        api.get('/orders')
      ]);
      setMenuItems(menuRes.data);
      setTables(tablesRes.data);
      setOrders(ordersRes.data);
    } catch (error) {
      toast.error('Failed to load data');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-secondary-sand" data-testid="admin-dashboard-page">
      {/* Header */}
      <div className="bg-primary text-white py-6 px-6 shadow-lg">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <button onClick={() => navigate('/')} className="flex items-center hover:opacity-80 transition-opacity" data-testid="back-home-btn">
            <ArrowLeft size={24} />
          </button>
          <h1 className="font-serif text-3xl md:text-4xl font-bold">Admin Dashboard</h1>
          <div className="w-6"></div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto p-6">
        {loading ? (
          <div className="flex items-center justify-center py-20">
            <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-b-4 border-primary"></div>
          </div>
        ) : (
          <Tabs value={activeTab} onValueChange={setActiveTab} className="space-y-6">
            <TabsList className="grid w-full grid-cols-3 max-w-2xl mx-auto bg-white border-2 border-stone-200 p-1 h-auto">
              <TabsTrigger value="menu" className="font-semibold py-3 data-[state=active]:bg-primary data-[state=active]:text-white" data-testid="menu-tab">
                Menu Items
              </TabsTrigger>
              <TabsTrigger value="tables" className="font-semibold py-3 data-[state=active]:bg-primary data-[state=active]:text-white" data-testid="tables-tab">
                Tables
              </TabsTrigger>
              <TabsTrigger value="orders" className="font-semibold py-3 data-[state=active]:bg-primary data-[state=active]:text-white" data-testid="orders-tab">
                Orders
              </TabsTrigger>
            </TabsList>

            {/* Menu Tab */}
            <TabsContent value="menu" className="space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="font-serif text-2xl text-primary-900">Menu Management</h2>
                <MenuItemDialog onSuccess={fetchData} />
              </div>
              <div className="grid md:grid-cols-2 lg:grid-cols-3 gap-4">
                {menuItems.map(item => (
                  <MenuItemCard key={item.id} item={item} onSuccess={fetchData} />
                ))}
              </div>
            </TabsContent>

            {/* Tables Tab */}
            <TabsContent value="tables" className="space-y-4">
              <div className="flex justify-between items-center">
                <h2 className="font-serif text-2xl text-primary-900">Table Management</h2>
                <TableDialog onSuccess={fetchData} />
              </div>
              <div className="grid sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {tables.map(table => (
                  <TableCard key={table.id} table={table} />
                ))}
              </div>
            </TabsContent>

            {/* Orders Tab */}
            <TabsContent value="orders" className="space-y-4">
              <h2 className="font-serif text-2xl text-primary-900">Order History</h2>
              <div className="space-y-3">
                {orders.slice(0, 50).map(order => (
                  <OrderCard key={order.id} order={order} />
                ))}
              </div>
            </TabsContent>
          </Tabs>
        )}
      </div>
    </div>
  );
}

// Menu Item Dialog Component
function MenuItemDialog({ item, onSuccess }) {
  const [open, setOpen] = useState(false);
  const [formData, setFormData] = useState(item || {
    name: '',
    description: '',
    price: '',
    category: '',
    image_url: '',
    available: true
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const data = {
        ...formData,
        price: parseFloat(formData.price)
      };
      
      if (item) {
        await api.put(`/menu/${item.id}`, data);
        toast.success('Menu item updated');
      } else {
        await api.post('/menu', data);
        toast.success('Menu item created');
      }
      setOpen(false);
      onSuccess();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to save menu item');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        {item ? (
          <Button size="sm" variant="outline" className="border-primary text-primary hover:bg-primary hover:text-white" data-testid={`edit-menu-${item.id}-btn`}>
            <Edit size={16} />
          </Button>
        ) : (
          <Button className="bg-primary hover:bg-primary-600 text-white rounded-full px-6" data-testid="add-menu-item-btn">
            <Plus size={18} className="mr-2" />
            Add Menu Item
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-w-md max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="font-serif text-primary-900">
            {item ? 'Edit Menu Item' : 'Add Menu Item'}
          </DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="name">Name *</Label>
            <Input
              id="name"
              value={formData.name}
              onChange={(e) => setFormData({...formData, name: e.target.value})}
              required
              data-testid="menu-name-input"
            />
          </div>
          <div>
            <Label htmlFor="description">Description</Label>
            <Textarea
              id="description"
              value={formData.description}
              onChange={(e) => setFormData({...formData, description: e.target.value})}
              data-testid="menu-description-input"
            />
          </div>
          <div>
            <Label htmlFor="price">Price (₱) *</Label>
            <Input
              id="price"
              type="number"
              step="0.01"
              value={formData.price}
              onChange={(e) => setFormData({...formData, price: e.target.value})}
              required
              data-testid="menu-price-input"
            />
          </div>
          <div>
            <Label htmlFor="category">Category *</Label>
            <Input
              id="category"
              value={formData.category}
              onChange={(e) => setFormData({...formData, category: e.target.value})}
              placeholder="e.g., Mains, Drinks, Desserts"
              required
              data-testid="menu-category-input"
            />
          </div>
          <div>
            <Label htmlFor="image_url">Image URL</Label>
            <Input
              id="image_url"
              type="url"
              value={formData.image_url}
              onChange={(e) => setFormData({...formData, image_url: e.target.value})}
              placeholder="https://..."
              data-testid="menu-image-input"
            />
          </div>
          <div className="flex items-center space-x-2">
            <Switch
              id="available"
              checked={formData.available}
              onCheckedChange={(checked) => setFormData({...formData, available: checked})}
              data-testid="menu-available-switch"
            />
            <Label htmlFor="available">Available</Label>
          </div>
          <Button type="submit" disabled={submitting} className="w-full bg-primary hover:bg-primary-600" data-testid="save-menu-item-btn">
            {submitting ? 'Saving...' : 'Save'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// Menu Item Card Component
function MenuItemCard({ item, onSuccess }) {
  const [deleting, setDeleting] = useState(false);

  const handleDelete = async () => {
    if (!window.confirm('Delete this menu item?')) return;
    
    setDeleting(true);
    try {
      await api.delete(`/menu/${item.id}`);
      toast.success('Menu item deleted');
      onSuccess();
    } catch (error) {
      toast.error('Failed to delete');
    } finally {
      setDeleting(false);
    }
  };

  return (
    <Card className="border-stone-200 shadow-md" data-testid={`menu-card-${item.id}`}>
      {item.image_url && (
        <div className="h-40 overflow-hidden">
          <img src={item.image_url} alt={item.name} className="w-full h-full object-cover" />
        </div>
      )}
      <CardContent className="p-4 space-y-3">
        <div className="flex justify-between items-start">
          <div>
            <h3 className="font-serif text-lg font-semibold text-primary-900">{item.name}</h3>
            <Badge className="mt-1">{item.category}</Badge>
          </div>
          <div className="flex gap-2">
            <MenuItemDialog item={item} onSuccess={onSuccess} />
            <Button
              size="sm"
              variant="outline"
              onClick={handleDelete}
              disabled={deleting}
              className="border-red-300 text-red-600 hover:bg-red-50"
              data-testid={`delete-menu-${item.id}-btn`}
            >
              <Trash2 size={16} />
            </Button>
          </div>
        </div>
        {item.description && (
          <p className="text-sm text-stone-600">{item.description}</p>
        )}
        <div className="flex justify-between items-center pt-2 border-t">
          <span className="font-bold text-lg text-accent">₱{item.price.toFixed(2)}</span>
          <Badge variant={item.available ? 'default' : 'secondary'} className={item.available ? 'bg-green-100 text-green-800' : ''}>
            {item.available ? 'Available' : 'Unavailable'}
          </Badge>
        </div>
      </CardContent>
    </Card>
  );
}

// Table Dialog Component
function TableDialog({ onSuccess }) {
  const [open, setOpen] = useState(false);
  const [tableNumber, setTableNumber] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      await api.post('/tables', { table_number: parseInt(tableNumber) });
      toast.success('Table created');
      setOpen(false);
      setTableNumber('');
      onSuccess();
    } catch (error) {
      toast.error(error.response?.data?.detail || 'Failed to create table');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button className="bg-primary hover:bg-primary-600 text-white rounded-full px-6" data-testid="add-table-btn">
          <Plus size={18} className="mr-2" />
          Add Table
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="font-serif text-primary-900">Add New Table</DialogTitle>
        </DialogHeader>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="table-number">Table Number *</Label>
            <Input
              id="table-number"
              type="number"
              value={tableNumber}
              onChange={(e) => setTableNumber(e.target.value)}
              required
              data-testid="table-number-input"
            />
          </div>
          <Button type="submit" disabled={submitting} className="w-full bg-primary hover:bg-primary-600" data-testid="save-table-btn">
            {submitting ? 'Creating...' : 'Create Table'}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}

// Table Card Component
function TableCard({ table }) {
  const downloadQR = () => {
    const link = document.createElement('a');
    link.href = table.qr_code;
    link.download = `table-${table.table_number}-qr.png`;
    link.click();
  };

  return (
    <Card className="border-stone-200 shadow-md" data-testid={`table-card-${table.id}`}>
      <CardContent className="p-4 space-y-3">
        <div className="flex justify-between items-start">
          <h3 className="font-serif text-2xl font-bold text-primary-900">Table #{table.table_number}</h3>
          <Badge className="bg-green-100 text-green-800">{table.status}</Badge>
        </div>
        {table.qr_code && (
          <div className="space-y-2">
            <img src={table.qr_code} alt={`Table ${table.table_number} QR`} className="w-full rounded border" />
            <Button
              onClick={downloadQR}
              variant="outline"
              className="w-full border-primary text-primary hover:bg-primary hover:text-white"
              data-testid={`download-qr-${table.id}-btn`}
            >
              <Download size={16} className="mr-2" />
              Download QR Code
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

// Order Card Component
function OrderCard({ order }) {
  return (
    <Card className="border-stone-200 shadow-sm" data-testid={`order-card-${order.id}`}>
      <CardContent className="p-4">
        <div className="flex justify-between items-start">
          <div className="space-y-1">
            <p className="text-sm text-stone-600">
              {new Date(order.created_at).toLocaleDateString()} at {new Date(order.created_at).toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' })}
            </p>
            <p className="font-semibold text-stone-900">Table #{order.table?.table_number}</p>
            <p className="text-sm text-stone-600">{order.items.length} item(s)</p>
          </div>
          <div className="text-right">
            <Badge className={
              order.status === 'served' ? 'bg-gray-100 text-gray-800' :
              order.status === 'ready' ? 'bg-green-100 text-green-800' :
              order.status === 'preparing' ? 'bg-blue-100 text-blue-800' :
              'bg-yellow-100 text-yellow-800'
            }>
              {order.status}
            </Badge>
            <p className="font-bold text-lg text-accent mt-2">₱{order.total.toFixed(2)}</p>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
