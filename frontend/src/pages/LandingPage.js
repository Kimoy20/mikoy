import { useNavigate } from 'react-router-dom';
import { useAuth } from '../contexts/AuthContext';
import { Button } from '../components/ui/button';
import { ShoppingBag, ChefHat, Settings, LogOut } from 'lucide-react';

export default function LandingPage() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();

  return (
    <div className="min-h-screen bg-secondary-sand" data-testid="landing-page">
      <div className="palm-shadow fixed inset-0 pointer-events-none"></div>
      
      {/* Hero Section */}
      <div
        className="relative min-h-screen flex flex-col items-center justify-center px-6"
        style={{
          backgroundImage: 'url(https://images.unsplash.com/photo-1622481227477-8db839366177?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2NjZ8MHwxfHNlYXJjaHwxfHxTaWFyZ2FvJTIwaXNsYW5kJTIwYmVhY2glMjBzY2VuZXJ5JTIwc3VyZnxlbnwwfHx8fDE3NzA1MzIyMzJ8MA&ixlib=rb-4.1.0&q=85)',
          backgroundSize: 'cover',
          backgroundPosition: 'center',
        }}
      >
        <div className="absolute inset-0 bg-gradient-to-b from-primary-900/40 via-primary-600/30 to-secondary-sand"></div>
        
        <div className="relative z-10 text-center space-y-8 max-w-4xl">
          <h1 className="font-serif font-bold text-5xl md:text-7xl text-white drop-shadow-2xl" data-testid="main-heading">
            Siaro Kaw
          </h1>
          <p className="font-sans text-xl md:text-2xl text-white/95 drop-shadow-lg max-w-2xl mx-auto">
            Experience authentic Siargao flavors with seamless QR ordering
          </p>
          
          <div className="flex flex-col sm:flex-row gap-4 justify-center items-center mt-12">
            <Button
              onClick={() => navigate('/order')}
              className="bg-accent hover:bg-accent/90 text-white font-bold text-lg px-10 py-7 rounded-full shadow-2xl hover:shadow-3xl transition-all duration-300 transform hover:scale-105"
              data-testid="order-now-btn"
            >
              <ShoppingBag className="mr-2" size={24} />
              Mangaon ta!
            </Button>
            
            {user ? (
              <div className="flex flex-col sm:flex-row gap-4">
                {(user.role === 'admin' || user.role === 'kitchen') && (
                  <Button
                    onClick={() => navigate('/kitchen')}
                    className="bg-secondary-wood hover:bg-secondary-wood/90 text-white font-semibold px-8 py-7 rounded-full shadow-xl"
                    data-testid="kitchen-btn"
                  >
                    <ChefHat className="mr-2" size={20} />
                    Kitchen
                  </Button>
                )}
                {user.role === 'admin' && (
                  <Button
                    onClick={() => navigate('/admin')}
                    className="bg-primary hover:bg-primary-600 text-white font-semibold px-8 py-7 rounded-full shadow-xl"
                    data-testid="admin-btn"
                  >
                    <Settings className="mr-2" size={20} />
                    Admin
                  </Button>
                )}
                <Button
                  onClick={logout}
                  variant="outline"
                  className="bg-white/10 backdrop-blur-sm border-white/30 text-white hover:bg-white/20 font-semibold px-8 py-7 rounded-full"
                  data-testid="logout-btn"
                >
                  <LogOut className="mr-2" size={20} />
                  Logout
                </Button>
              </div>
            ) : (
              <Button
                onClick={() => navigate('/auth')}
                variant="outline"
                className="bg-white/10 backdrop-blur-sm border-white/30 text-white hover:bg-white/20 font-semibold px-8 py-7 rounded-full"
                data-testid="signin-btn"
              >
                Sign In
              </Button>
            )}
          </div>
        </div>
      </div>

      {/* Features Section */}
      <div className="relative py-20 px-6 bg-white">
        <div className="max-w-6xl mx-auto">
          <h2 className="font-serif text-4xl md:text-5xl text-primary-900 text-center mb-16" data-testid="features-heading">
            Why Choose Siaro Kaw?
          </h2>
          <div className="grid md:grid-cols-3 gap-8">
            <div className="text-center space-y-4 p-8 rounded-2xl hover:shadow-lg transition-shadow" data-testid="feature-1">
              <div className="w-16 h-16 bg-primary/10 rounded-full flex items-center justify-center mx-auto">
                <ShoppingBag className="text-primary" size={32} />
              </div>
              <h3 className="font-serif text-2xl text-primary-800">QR Ordering</h3>
              <p className="text-stone-600 leading-relaxed">
                Scan, browse, and order directly from your table. No waiting for menus!
              </p>
            </div>
            <div className="text-center space-y-4 p-8 rounded-2xl hover:shadow-lg transition-shadow" data-testid="feature-2">
              <div className="w-16 h-16 bg-accent/10 rounded-full flex items-center justify-center mx-auto">
                <ChefHat className="text-accent" size={32} />
              </div>
              <h3 className="font-serif text-2xl text-primary-800">Fresh Preparation</h3>
              <p className="text-stone-600 leading-relaxed">
                Your order goes straight to the kitchen for immediate preparation.
              </p>
            </div>
            <div className="text-center space-y-4 p-8 rounded-2xl hover:shadow-lg transition-shadow" data-testid="feature-3">
              <div className="w-16 h-16 bg-accent-ocean/10 rounded-full flex items-center justify-center mx-auto">
                <Settings className="text-accent-ocean" size={32} />
              </div>
              <h3 className="font-serif text-2xl text-primary-800">Real-time Updates</h3>
              <p className="text-stone-600 leading-relaxed">
                Track your order status in real-time. Know exactly when it's ready.
              </p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}