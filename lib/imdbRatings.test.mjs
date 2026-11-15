import test from 'node:test';
import assert from 'node:assert/strict';
import { applyRatingsToDexterData } from './ratingsHelper.js';

test('applyRatingsToDexterData updates series and episode ratings', () => {
  const mockBase = {
    resurrection: {
      rating: '8.5',
      seasons: {
        '1': [
          { episode_number: 1, vote_average: '9.0' },
          { episode_number: 2, vote_average: '9.0' }
        ],
        '2': [
          { episode_number: 1, vote_average: '9.0' },
          { episode_number: 2, vote_average: '9.0' },
          { episode_number: 3, vote_average: '9.0' }
        ]
      }
    }
  };

  const liveRatings = {
    resurrection: {
      rating: '9.0',
      episodes: {
        '1_1': '8.9',
        '1_2': '8.7',
        '2_1': '8.8',
        '2_2': '8.7',
        '2_3': '9.2',
        '2_4': null
      }
    }
  };

  const result = applyRatingsToDexterData(mockBase, liveRatings);

  assert.equal(result.resurrection.rating, '9.0');
  assert.equal(result.resurrection.seasons['1'][0].vote_average, '8.9');
  assert.equal(result.resurrection.seasons['1'][1].vote_average, '8.7');
  assert.equal(result.resurrection.seasons['2'][0].vote_average, '8.8');
  assert.equal(result.resurrection.seasons['2'][1].vote_average, '8.7');
  assert.equal(result.resurrection.seasons['2'][2].vote_average, '9.2');

  // Verify original object was not mutated
  assert.equal(mockBase.resurrection.rating, '8.5');
  assert.equal(mockBase.resurrection.seasons['2'][0].vote_average, '9.0');
});

test('applyRatingsToDexterData handles missing ratings gracefully', () => {
  const mockBase = {
    dexter: {
      rating: '8.6',
      seasons: {
        '1': [{ episode_number: 1, vote_average: '8.7' }]
      }
    }
  };

  assert.deepEqual(applyRatingsToDexterData(mockBase, null), mockBase);
  assert.deepEqual(applyRatingsToDexterData(mockBase, {}), mockBase);
});
