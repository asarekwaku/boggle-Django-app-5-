from django.db import models
from django.contrib.auth.models import User

# creating a model class below
class Games(models.Model):
    name = models.CharField(max_length=100)
    size = models.IntegerField()
    grid = models.TextField() # Serialize the 2d array to a string:
    foundwords = models.TextField() #Serialize the array of words to a single string:
    created_at = models.DateTimeField(auto_now_add=True)
    user = models.ForeignKey(User, on_delete=models.CASCADE, null=True, blank=True)

    def __str__(self):
        return f'Name: {self.name} Size: {self.size} Grid: {self.grid}'

class Leaderboard(models.Model):
    user = models.ForeignKey(User, on_delete=models.CASCADE)
    game = models.ForeignKey(Games, on_delete=models.CASCADE)
    score = models.IntegerField(default=0)
    words_found = models.IntegerField(default=0)
    played_at = models.DateTimeField(auto_now_add=True)

    class Meta:
        ordering = ['-score', '-words_found']

    def __str__(self):
        return f'{self.user.username} - Score: {self.score} - Game: {self.game.name}'
