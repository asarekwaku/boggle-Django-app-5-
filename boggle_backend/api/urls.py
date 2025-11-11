from django.urls import path
from .views import (
    get_game, get_games, create_game, save_game,
    register, login_view, get_current_user,
    submit_score, get_leaderboard
)

urlpatterns = [
    # Game endpoints
    path('game/<int:pk>', get_game, name='get_game'),
    path('games/', get_games, name='get_games'),
    path('game/create/<int:size>', create_game, name='create_game'),
    path('game/save/', save_game, name='save_game'),
    
    # Authentication endpoints
    path('auth/register/', register, name='register'),
    path('auth/login/', login_view, name='login'),
    path('auth/user/', get_current_user, name='get_current_user'),
    
    # Leaderboard endpoints
    path('leaderboard/', get_leaderboard, name='get_leaderboard'),
    path('leaderboard/submit/', submit_score, name='submit_score'),
]

